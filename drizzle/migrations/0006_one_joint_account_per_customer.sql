create or replace function public._has_joint_account(_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.account_owners o join public.accounts a on a.id=o.account_id
    where o.user_id=_user and a.kind='joint' and a.status<>'closed')
$$;
revoke all on function public._has_joint_account(uuid) from public, anon, authenticated;

create or replace function public.open_account(_kind account_kind, _nickname text)
returns uuid language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if (select count(*) from public.accounts where created_by=auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many account applications. Try again later.'; end if;
  if _kind='joint' then
    perform pg_advisory_xact_lock(hashtext('joint:'||auth.uid()::text));
    if public._has_joint_account(auth.uid()) then raise exception 'You can only have one joint account'; end if;
  end if;
  aid := public._create_account(_kind,_nickname,auth.uid(), case when _kind='individual' then 'active'::account_status else 'pending'::account_status end);
  perform public._audit('account.open', aid::text, jsonb_build_object('kind',_kind));
  perform public._notify(auth.uid(),'account', case when _kind='individual' then 'Account opened' else 'Joint account application started' end,
    case when _kind='individual' then 'Your individual account is active.' else 'Invite a co-owner to continue your joint account application.' end);
  return aid;
end $$;

create or replace function public.invite_joint_owner(_account uuid, _email text)
returns void language plpgsql security definer set search_path = public as $$
declare inv uuid; acc record;
begin
  select * into acc from public.accounts where id=_account;
  if acc is null or acc.kind<>'joint' or not exists(select 1 from public.account_owners where account_id=_account and user_id=auth.uid() and is_primary) then
    raise exception 'Only the primary owner of a joint account can invite'; end if;
  select id into inv from public.profiles where lower(email)=lower(trim(_email));
  if inv is null then raise exception 'No registered Veloce customer with that email'; end if;
  if inv = auth.uid() then raise exception 'You cannot invite yourself'; end if;
  if public._has_joint_account(inv) then raise exception 'That customer already has a joint account'; end if;
  insert into public.joint_invitations(account_id,inviter_id,invitee_id) values (_account,auth.uid(),inv)
    on conflict (account_id,invitee_id) do update set status='pending', responded_at=null;
  perform public._notify(inv,'joint_invite','Joint account invitation',(select full_name from public.profiles where id=auth.uid())||' invited you to join a joint account.');
  perform public._audit('joint.invite', _account::text, jsonb_build_object('invitee',inv));
end $$;

create or replace function public.respond_joint_invitation(_invitation uuid, _accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare i record;
begin
  select * into i from public.joint_invitations where id=_invitation and invitee_id=auth.uid() and status='pending';
  if i is null then raise exception 'Invitation not found'; end if;
  if _accept then
    perform pg_advisory_xact_lock(hashtext('joint:'||auth.uid()::text));
    if public._has_joint_account(auth.uid()) then raise exception 'You can only have one joint account'; end if;
  end if;
  update public.joint_invitations set status = case when _accept then 'accepted' else 'declined' end, responded_at=now() where id=_invitation;
  if _accept then
    insert into public.account_owners(account_id,user_id,is_primary) values (i.account_id,auth.uid(),false) on conflict do nothing;
    perform public._notify(i.inviter_id,'joint_accept','Joint invitation accepted',(select full_name from public.profiles where id=auth.uid())||' accepted. Your application is now awaiting administrator review.');
  else
    perform public._notify(i.inviter_id,'joint_decline','Joint invitation declined','Your invitation was declined.');
  end if;
  perform public._audit('joint.respond', i.account_id::text, jsonb_build_object('accepted',_accept));
end $$;