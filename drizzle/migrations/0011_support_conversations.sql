create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.support_requests(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index support_messages_request_created_idx on public.support_messages(request_id, created_at);
grant select on public.support_messages to authenticated;
grant all on public.support_messages to service_role;
alter table public.support_messages enable row level security;
create policy "support conversation participants read messages"
on public.support_messages for select to authenticated
using (
  exists (
    select 1 from public.support_requests r
    where r.id = request_id
      and (r.user_id = auth.uid() or public.is_admin_mfa())
  )
);

alter table public.support_requests add column updated_at timestamptz not null default now();

create or replace function public.create_support_request(_subject text, _message text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if char_length(trim(_subject)) not between 1 and 200 then
    raise exception 'Subject must be between 1 and 200 characters';
  end if;
  if char_length(trim(_message)) not between 1 and 4000 then
    raise exception 'Message must be between 1 and 4000 characters';
  end if;

  insert into public.support_requests(user_id, subject, message)
  values (auth.uid(), trim(_subject), trim(_message))
  returning id into _id;

  insert into public.notifications(user_id, kind, title, body)
  select ur.user_id, 'support', 'New support request', 'A customer sent a request. Open Support to respond.'
  from public.user_roles ur
  where ur.role = 'admin';

  return _id;
end;
$$;

create or replace function public.send_support_reply(_request uuid, _message text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _ticket public.support_requests%rowtype;
  _id uuid;
  _admin_reply boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if char_length(trim(_message)) not between 1 and 4000 then
    raise exception 'Message must be between 1 and 4000 characters';
  end if;

  select * into _ticket from public.support_requests where id = _request;
  if _ticket.id is null then
    raise exception 'Support request not found';
  end if;
  if _ticket.user_id <> auth.uid() and not public.is_admin_mfa() then
    raise exception 'Not permitted';
  end if;

  _admin_reply := public.is_admin_mfa() and _ticket.user_id <> auth.uid();

  insert into public.support_messages(request_id, sender_id, body)
  values (_request, auth.uid(), trim(_message))
  returning id into _id;

  update public.support_requests
  set status = 'open', updated_at = now()
  where id = _request;

  if _admin_reply then
    perform public._notify(_ticket.user_id, 'support', 'New reply from Veloce Support', 'Open Support to read the reply to your request.');
    perform public._audit('admin.support_reply', _request::text, jsonb_build_object('message_id', _id));
  else
    insert into public.notifications(user_id, kind, title, body)
    select ur.user_id, 'support', 'Customer replied to a support request', 'Open Support to read the reply and respond.'
    from public.user_roles ur
    where ur.role = 'admin';
  end if;

  return _id;
end;
$$;

create or replace function public.admin_resolve_support(_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _ticket public.support_requests%rowtype;
begin
  perform public._require_admin();
  update public.support_requests
  set status = 'resolved', updated_at = now()
  where id = _id
  returning * into _ticket;
  if _ticket.id is null then
    raise exception 'Support request not found';
  end if;
  perform public._notify(_ticket.user_id, 'support', 'Support request resolved', 'Your support request was marked resolved. You can reply to reopen it.');
  perform public._audit('admin.support_resolve', _id::text, '{}');
end;
$$;

revoke execute on function public.create_support_request(text,text), public.send_support_reply(uuid,text), public.admin_resolve_support(uuid) from public, anon;
grant execute on function public.create_support_request(text,text), public.send_support_reply(uuid,text), public.admin_resolve_support(uuid) to authenticated;