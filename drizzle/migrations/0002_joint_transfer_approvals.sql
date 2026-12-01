create table public.transfer_requests (
 id uuid primary key default gen_random_uuid(), from_account uuid not null references public.accounts(id), to_number text not null, amount numeric(14,2) not null check(amount>0), description text, requested_by uuid not null, approved_by uuid, status text not null default 'pending' check(status in ('pending','completed','rejected')), idempotency_key text not null unique, reference text, created_at timestamptz not null default now()
);
grant select on public.transfer_requests to authenticated;
grant all on public.transfer_requests to service_role;
alter table public.transfer_requests enable row level security;
create policy "owners read transfer approvals" on public.transfer_requests for select to authenticated using (public.is_account_owner(from_account) or public.is_admin_mfa());

alter function public.transfer_credits(uuid,text,numeric,text,text) rename to _execute_transfer;
revoke all on function public._execute_transfer(uuid,text,numeric,text,text) from public,anon,authenticated;
-- Retain the atomic engine, remove its old unsupported threshold restriction.
do $$
declare definition text;
begin
 select pg_get_functiondef('public._execute_transfer(uuid,text,numeric,text,text)'::regprocedure) into definition;
 definition:=replace(definition,'if src.dual_authorization and src.kind=''joint'' and _amount > 1000 then','if false then');
 execute definition;
end $$;
create or replace function public.transfer_credits(_from uuid,_to_number text,_amount numeric,_description text,_idempotency_key text)
returns text language plpgsql security definer set search_path=public as $$
declare acc record; r record; ref text;
begin
 if auth.uid() is null then raise exception 'Not authenticated'; end if;
 if _idempotency_key is null or length(_idempotency_key)<8 then raise exception 'Missing idempotency key'; end if;
 perform pg_advisory_xact_lock(hashtextextended(_idempotency_key,0));
 if not exists(select 1 from public.account_owners where account_id=_from and user_id=auth.uid() and confirmed and can_transfer) then raise exception 'Not authorized'; end if;
 select * into r from public.transfer_requests where idempotency_key=_idempotency_key;
 if found then
  if r.requested_by<>auth.uid() then raise exception 'Idempotency key belongs to another customer'; end if;
  return coalesce(r.reference,'PENDING:'||r.id::text);
 end if;
 select reference into ref from public.journal_entries where idempotency_key=_idempotency_key and created_by=auth.uid();
 if found then return ref; end if;
 if exists(select 1 from public.journal_entries where idempotency_key=_idempotency_key) then raise exception 'Invalid idempotency key'; end if;
 select * into acc from public.accounts where id=_from;
 if acc.status<>'active' then raise exception 'Account is not active'; end if;
 if _amount is null or _amount<=0 or _amount<>round(_amount,2) or _amount>1000000 then raise exception 'Invalid amount'; end if;
 if not exists(select 1 from public.accounts where account_number=trim(_to_number) and status='active' and id<>_from) then raise exception 'Invalid recipient account'; end if;
 if acc.balance<_amount then raise exception 'Insufficient virtual-credit balance'; end if;
 if acc.kind='joint' and acc.dual_authorization then
  if (select count(*) from public.transfer_requests where requested_by=auth.uid() and created_at>now()-interval '1 minute')>=10 then raise exception 'Too many transfer requests'; end if;
  insert into public.transfer_requests(from_account,to_number,amount,description,requested_by,idempotency_key) values(_from,trim(_to_number),_amount,left(_description,280),auth.uid(),_idempotency_key) returning * into r;
  insert into public.notifications(user_id,kind,title,body) select user_id,'transfer_approval','Transfer approval requested',_amount||' VC requires your review in Transfers.' from public.account_owners where account_id=_from and user_id<>auth.uid();
  perform public._audit('transfer.request',r.id::text,jsonb_build_object('amount',_amount));
  return 'PENDING:'||r.id::text;
 end if;
 return public._execute_transfer(_from,_to_number,_amount,_description,_idempotency_key);
end $$;
revoke all on function public.transfer_credits(uuid,text,numeric,text,text) from public,anon;
grant execute on function public.transfer_credits(uuid,text,numeric,text,text) to authenticated;

create function public.respond_transfer_request(_request uuid,_approve boolean) returns text language plpgsql security definer set search_path=public as $$
declare r record; ref text;
begin
 select * into r from public.transfer_requests where id=_request for update;
 if not found or not exists(select 1 from public.account_owners where account_id=r.from_account and user_id=auth.uid() and confirmed and can_transfer) or r.requested_by=auth.uid() then raise exception 'A different authorized co-owner must review this transfer'; end if;
 if r.status<>'pending' then return coalesce(r.reference,r.status); end if;
 if _approve then
  ref:=public._execute_transfer(r.from_account,r.to_number,r.amount,r.description,r.idempotency_key);
  update public.transfer_requests set status='completed',approved_by=auth.uid(),reference=ref where id=r.id;
 else
  ref:='rejected'; update public.transfer_requests set status='rejected',approved_by=auth.uid() where id=r.id;
 end if;
 perform public._notify(r.requested_by,'transfer_approval','Transfer request '||case when _approve then 'approved' else 'rejected' end,ref);
 perform public._audit('transfer.review',r.id::text,jsonb_build_object('approved',_approve));
 return ref;
end $$;
revoke all on function public.respond_transfer_request(uuid,boolean) from public,anon;
grant execute on function public.respond_transfer_request(uuid,boolean) to authenticated;

create function public.set_owner_permission(_account uuid,_owner uuid,_can_transfer boolean) returns void language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.account_owners where account_id=_account and user_id=auth.uid() and is_primary) then raise exception 'Only primary owners can change permissions'; end if;
 if _owner=auth.uid() then raise exception 'Cannot revoke your own primary permission'; end if;
 update public.account_owners set can_transfer=_can_transfer where account_id=_account and user_id=_owner and not is_primary;
 if not found then raise exception 'Co-owner not found'; end if;
 perform public._audit('account.permission',_account::text,jsonb_build_object('owner',_owner,'can_transfer',_can_transfer));
end $$;
revoke all on function public.set_owner_permission(uuid,uuid,boolean) from public,anon;
grant execute on function public.set_owner_permission(uuid,uuid,boolean) to authenticated;

-- A security-barrier view exposes only shared owners' names, never private identity fields.
create view public.owner_names with (security_barrier=true) as select p.id,p.full_name from public.profiles p where p.id=auth.uid() or public.is_admin_mfa() or exists(select 1 from public.account_owners a join public.account_owners b on a.account_id=b.account_id where a.user_id=auth.uid() and b.user_id=p.id);
grant select on public.owner_names to authenticated;
drop policy "own profile" on public.profiles;
create policy "own profile" on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin_mfa());

-- Serialize admin adjustments by idempotency key and protect reused keys across actors.
alter function public.admin_adjust_credits(uuid,numeric,text,text) rename to _adjust_credits;
revoke all on function public._adjust_credits(uuid,numeric,text,text) from public,anon,authenticated;
create function public.admin_adjust_credits(_account uuid,_amount numeric,_reason text,_idempotency_key text) returns text language plpgsql security definer set search_path=public as $$
begin
 perform public._require_admin();
 if _idempotency_key is null or length(_idempotency_key)<8 then raise exception 'Missing idempotency key'; end if;
 perform pg_advisory_xact_lock(hashtextextended(_idempotency_key,0));
 if exists(select 1 from public.journal_entries where idempotency_key=_idempotency_key and created_by<>auth.uid()) then raise exception 'Invalid idempotency key'; end if;
 return public._adjust_credits(_account,_amount,_reason,_idempotency_key);
end $$;
revoke all on function public.admin_adjust_credits(uuid,numeric,text,text) from public,anon;
grant execute on function public.admin_adjust_credits(uuid,numeric,text,text) to authenticated;
