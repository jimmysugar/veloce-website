create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  ssn text not null,
  id_front_path text not null,
  id_back_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  rejection_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, insert on public.verification_requests to authenticated;
grant all on public.verification_requests to service_role;
alter table public.verification_requests enable row level security;

create policy "own verification read" on public.verification_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin_mfa());
create policy "own verification insert" on public.verification_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

create policy "upload own id documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'id-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own id documents" on storage.objects for select to authenticated
  using (bucket_id = 'id-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin_mfa()));

create or replace function public.admin_set_verification_status(_id uuid, _status text, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v record;
begin
  perform public._require_admin();
  if _status not in ('approved','rejected') then raise exception 'Invalid status'; end if;
  update public.verification_requests
     set status=_status, rejection_reason=case when _status='rejected' then nullif(trim(coalesce(_reason,'')), '') else null end,
         reviewed_by=auth.uid(), reviewed_at=now()
   where id=_id and status='pending'
  returning * into v;
  if v is null then raise exception 'Verification request not found or already reviewed'; end if;
  perform public._notify(v.user_id,'security','Verification '||_status,
    case when _status='approved' then 'Your identity verification has been approved.'
         else 'Your identity verification was rejected.'||case when v.rejection_reason is not null then ' Reason: '||v.rejection_reason else '' end end);
  perform public._audit('admin.verification', _id::text, jsonb_build_object('status',_status,'user',v.user_id));
end $$;

revoke execute on function public.admin_set_verification_status(uuid,text,text) from anon;