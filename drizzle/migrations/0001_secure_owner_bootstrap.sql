create table public.platform_setup (singleton boolean primary key default true check(singleton), owner_email text);
grant all on public.platform_setup to service_role;
alter table public.platform_setup enable row level security;

create or replace function public.can_claim_admin() returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and not exists(select 1 from public.user_roles where role='admin')
 and exists(select 1 from public.platform_setup s join auth.users u on u.id=auth.uid() where lower(u.email)=lower(s.owner_email) and u.email_confirmed_at is not null);
$$;
revoke all on function public.can_claim_admin() from public,anon;
grant execute on function public.can_claim_admin() to authenticated;
create or replace function public.claim_first_admin() returns boolean language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Not authenticated'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'Verified two-factor authentication required'; end if;
 perform pg_advisory_xact_lock(424242);
 if not public.can_claim_admin() then raise exception 'Only the configured, email-verified platform owner can establish the first administrator'; end if;
 insert into public.user_roles(user_id,role) values(auth.uid(),'admin');
 perform public._audit('admin.bootstrap',auth.uid()::text,'{}');
 return true;
end $$;

revoke update on public.profiles from authenticated;
grant update(full_name,phone,address) on public.profiles to authenticated;
revoke update on public.notifications from authenticated;
grant update(read) on public.notifications to authenticated;

create or replace function public.sync_verified_email() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.email is distinct from old.email then update public.profiles set email=coalesce(new.email,'') where id=new.id; end if;
 return new;
end $$;
create trigger veloce_sync_email after update of email on auth.users for each row execute function public.sync_verified_email();
revoke all on function public.sync_verified_email() from public,anon,authenticated;

create or replace function public.assert_balanced_journal() returns trigger language plpgsql security definer set search_path=public as $$
declare eid uuid; total numeric; legs integer;
begin
 eid:=case when TG_TABLE_NAME='journal_entries' then new.id else new.entry_id end;
 select coalesce(sum(amount),0),count(*) into total,legs from public.journal_postings where entry_id=eid;
 if total<>0 or legs<2 then raise exception 'Unbalanced journal entry'; end if;
 return new;
end $$;
create constraint trigger balanced_journal after insert on public.journal_entries deferrable initially deferred for each row execute function public.assert_balanced_journal();
create constraint trigger balanced_postings after insert or update on public.journal_postings deferrable initially deferred for each row execute function public.assert_balanced_journal();
revoke all on function public.assert_balanced_journal() from public,anon,authenticated;
