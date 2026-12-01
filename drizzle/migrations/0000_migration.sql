
-- ROLES
create type public.app_role as enum ('admin','customer');
create type public.account_kind as enum ('individual','joint');
create type public.account_status as enum ('pending','active','suspended','closed');
create type public.card_tier as enum ('standard','premium','gold','joint');
create type public.card_status as enum ('requested','active','locked','rejected','replaced');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null unique,
  full_name text not null default '',
  email text not null default '',
  phone text,
  address text,
  date_of_birth date,
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;

-- admin with MFA (aal2)
create or replace function public.is_admin_mfa()
returns boolean language sql stable security definer set search_path = public
as $$ select public.has_role(auth.uid(),'admin') and coalesce(auth.jwt()->>'aal','') = 'aal2' $$;

create policy "own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_admin_mfa());

-- ACCOUNTS
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  account_number text not null unique,
  nickname text not null default 'Veloce Account',
  kind account_kind not null,
  status account_status not null default 'pending',
  balance numeric(14,2) not null default 0 check (balance >= 0),
  dual_authorization boolean not null default false,
  created_by uuid not null,
  created_at timestamptz not null default now()
);
grant select on public.accounts to authenticated;
grant all on public.accounts to service_role;
alter table public.accounts enable row level security;

create table public.account_owners (
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_primary boolean not null default false,
  can_transfer boolean not null default true,
  confirmed boolean not null default true,
  added_at timestamptz not null default now(),
  primary key (account_id, user_id)
);
grant select on public.account_owners to authenticated;
grant all on public.account_owners to service_role;
alter table public.account_owners enable row level security;

create or replace function public.is_account_owner(_account uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.account_owners where account_id=_account and user_id=auth.uid() and confirmed) $$;

create policy "owners read accounts" on public.accounts for select to authenticated using (public.is_account_owner(id) or created_by = auth.uid() or public.is_admin_mfa());
create policy "owners read co-owners" on public.account_owners for select to authenticated using (public.is_account_owner(account_id) or user_id = auth.uid() or public.is_admin_mfa());

create policy "own profile" on public.profiles for select to authenticated using (
  id = auth.uid() or public.is_admin_mfa()
  or exists (select 1 from public.account_owners a join public.account_owners b on a.account_id=b.account_id where a.user_id=auth.uid() and b.user_id=profiles.id)
);
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create table public.joint_invitations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (account_id, invitee_id)
);
grant select on public.joint_invitations to authenticated;
grant all on public.joint_invitations to service_role;
alter table public.joint_invitations enable row level security;
create policy "invitation parties" on public.joint_invitations for select to authenticated using (inviter_id=auth.uid() or invitee_id=auth.uid() or public.is_admin_mfa());

-- LEDGER (double entry)
create table public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  account_id uuid unique references public.accounts(id) on delete cascade
);
grant all on public.ledger_accounts to service_role;
alter table public.ledger_accounts enable row level security;
insert into public.ledger_accounts(code,name) values ('SYS-CREDIT-RESERVE','Virtual credit issuance reserve');

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  entry_type text not null check (entry_type in ('transfer','credit_allocation','credit_deduction')),
  description text,
  idempotency_key text unique,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant all on public.journal_entries to service_role;
alter table public.journal_entries enable row level security;

create table public.journal_postings (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.journal_entries(id) on delete cascade,
  ledger_account_id uuid not null references public.ledger_accounts(id),
  amount numeric(14,2) not null check (amount <> 0)
);
grant all on public.journal_postings to service_role;
alter table public.journal_postings enable row level security;

-- Customer-facing transaction view table (one row per account leg)
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.journal_entries(id) on delete cascade,
  reference text not null,
  account_id uuid not null references public.accounts(id) on delete cascade,
  tx_type text not null check (tx_type in ('transfer_in','transfer_out','credit_allocation','credit_deduction')),
  amount numeric(14,2) not null,
  balance_after numeric(14,2) not null,
  counterparty_name text,
  counterparty_account text,
  description text,
  status text not null default 'completed',
  created_at timestamptz not null default now()
);
create index on public.transactions(account_id, created_at desc);
grant select on public.transactions to authenticated;
grant all on public.transactions to service_role;
alter table public.transactions enable row level security;
create policy "owners read tx" on public.transactions for select to authenticated using (public.is_account_owner(account_id) or public.is_admin_mfa());

create table public.credit_adjustments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  account_id uuid not null references public.accounts(id),
  amount numeric(14,2) not null,
  reason text not null,
  admin_id uuid not null,
  created_at timestamptz not null default now()
);
grant select on public.credit_adjustments to authenticated;
grant all on public.credit_adjustments to service_role;
alter table public.credit_adjustments enable row level security;
create policy "admins read adjustments" on public.credit_adjustments for select to authenticated using (public.is_admin_mfa());

create table public.virtual_cards (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tier card_tier not null,
  cardholder_name text not null,
  masked_identifier text not null,
  expires text not null,
  status card_status not null default 'requested',
  created_at timestamptz not null default now()
);
grant select on public.virtual_cards to authenticated;
grant all on public.virtual_cards to service_role;
alter table public.virtual_cards enable row level security;
create policy "card owner" on public.virtual_cards for select to authenticated using (user_id=auth.uid() or public.is_admin_mfa());

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "own notifications" on public.notifications for select to authenticated using (user_id=auth.uid());
create policy "mark own read" on public.notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null check (length(subject) between 1 and 200),
  message text not null check (length(message) between 1 and 4000),
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);
grant select, insert on public.support_requests to authenticated;
grant all on public.support_requests to service_role;
alter table public.support_requests enable row level security;
create policy "own support read" on public.support_requests for select to authenticated using (user_id=auth.uid() or public.is_admin_mfa());
create policy "own support insert" on public.support_requests for insert to authenticated with check (user_id=auth.uid() and status='open');

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "admins read audit" on public.audit_logs for select to authenticated using (public.is_admin_mfa());

-- HELPERS
create or replace function public._notify(_user uuid, _kind text, _title text, _body text)
returns void language sql security definer set search_path = public
as $$ insert into public.notifications(user_id,kind,title,body) values (_user,_kind,_title,_body) $$;

create or replace function public._audit(_action text, _target text, _details jsonb)
returns void language sql security definer set search_path = public
as $$ insert into public.audit_logs(actor_id,action,target,details) values (auth.uid(),_action,_target,coalesce(_details,'{}'::jsonb)) $$;

create or replace function public._gen_ref(_prefix text)
returns text language sql volatile set search_path = public
as $$ select _prefix || '-' || to_char(now(),'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)) $$;

create or replace function public._new_account_number()
returns text language plpgsql volatile set search_path = public as $$
declare n text;
begin
  loop
    n := '7104' || lpad((floor(random()*100000000))::bigint::text, 8, '0');
    exit when not exists (select 1 from public.accounts where account_number=n);
  end loop;
  return n;
end $$;

create or replace function public._create_account(_kind account_kind, _nickname text, _owner uuid, _status account_status)
returns uuid language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  insert into public.accounts(account_number,nickname,kind,status,created_by)
  values (public._new_account_number(), coalesce(nullif(trim(_nickname),''), case when _kind='joint' then 'Joint Account' else 'Individual Account' end), _kind, _status, _owner)
  returning id into aid;
  insert into public.account_owners(account_id,user_id,is_primary) values (aid,_owner,true);
  insert into public.ledger_accounts(code,name,account_id) values ('CUST-'||aid::text,'Customer account',aid);
  return aid;
end $$;

-- SIGNUP TRIGGER
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare cid text;
begin
  loop
    cid := 'VC' || lpad((floor(random()*10000000))::bigint::text, 7, '0');
    exit when not exists (select 1 from public.profiles where customer_id=cid);
  end loop;
  insert into public.profiles(id,customer_id,full_name,email,phone,address,date_of_birth)
  values (new.id, cid,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.email,''),
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'address',
    nullif(new.raw_user_meta_data->>'date_of_birth','')::date);
  insert into public.user_roles(user_id,role) values (new.id,'customer');
  perform public._notify(new.id,'registration','Welcome to Veloce Bank','Your customer profile '||cid||' has been created. Open your first account to get started.');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- CUSTOMER RPCs
create or replace function public.open_account(_kind account_kind, _nickname text)
returns uuid language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if (select count(*) from public.accounts where created_by=auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many account applications. Try again later.'; end if;
  -- individual accounts open immediately; joint accounts need invitee acceptance + admin approval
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
  update public.joint_invitations set status = case when _accept then 'accepted' else 'declined' end, responded_at=now() where id=_invitation;
  if _accept then
    insert into public.account_owners(account_id,user_id,is_primary) values (i.account_id,auth.uid(),false) on conflict do nothing;
    perform public._notify(i.inviter_id,'joint_accept','Joint invitation accepted',(select full_name from public.profiles where id=auth.uid())||' accepted. Your application is now awaiting administrator review.');
  else
    perform public._notify(i.inviter_id,'joint_decline','Joint invitation declined','Your invitation was declined.');
  end if;
  perform public._audit('joint.respond', i.account_id::text, jsonb_build_object('accepted',_accept));
end $$;

create or replace function public.set_dual_authorization(_account uuid, _on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from public.account_owners where account_id=_account and user_id=auth.uid() and is_primary) then raise exception 'Not permitted'; end if;
  update public.accounts set dual_authorization=_on where id=_account;
  perform public._audit('account.dual_auth', _account::text, jsonb_build_object('on',_on));
end $$;

create or replace function public.lookup_recipient(_account_number text)
returns table(display_name text, nickname text) language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  return query
  select string_agg(split_part(p.full_name,' ',1) || coalesce(' ' || left(nullif(split_part(p.full_name,' ',2),''),1) || '.',''), ' & ')::text, a.nickname
  from public.accounts a join public.account_owners o on o.account_id=a.id and o.confirmed join public.profiles p on p.id=o.user_id
  where a.account_number = trim(_account_number) and a.status='active'
  group by a.nickname;
end $$;

-- TRANSFER ENGINE
create or replace function public.transfer_credits(_from uuid, _to_number text, _amount numeric, _description text, _idempotency_key text)
returns text language plpgsql security definer set search_path = public as $$
declare src record; dst record; eid uuid; ref text; existing text; sname text; dname text; lsrc uuid; ldst uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if _idempotency_key is null or length(_idempotency_key) < 8 then raise exception 'Missing idempotency key'; end if;
  select reference into existing from public.journal_entries where idempotency_key=_idempotency_key;
  if existing is not null then return existing; end if;
  if _amount is null or _amount <= 0 or _amount <> round(_amount,2) then raise exception 'Invalid amount'; end if;
  if _amount > 1000000 then raise exception 'Amount exceeds single transfer limit'; end if;
  if (select count(*) from public.journal_entries where created_by=auth.uid() and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Too many transfers. Please wait a moment.'; end if;
  if not exists(select 1 from public.account_owners where account_id=_from and user_id=auth.uid() and confirmed and can_transfer) then
    raise exception 'You are not authorized to transfer from this account'; end if;
  select id into dst from public.accounts where account_number=trim(_to_number);
  if dst.id is null then raise exception 'Recipient account not found'; end if;
  if dst.id = _from then raise exception 'Cannot transfer to the same account'; end if;
  -- lock both rows in a stable order to prevent deadlocks / concurrent overspend
  perform 1 from public.accounts where id in (_from, dst.id) order by id for update;
  select * into src from public.accounts where id=_from;
  select * into dst from public.accounts where id=dst.id;
  if src.status<>'active' then raise exception 'Source account is not active'; end if;
  if dst.status<>'active' then raise exception 'Recipient account is not active'; end if;
  if src.dual_authorization and src.kind='joint' and _amount > 1000 then
    raise exception 'Dual authorization is enabled: transfers above 1,000 require co-owner approval (contact support)'; end if;
  if src.balance < _amount then raise exception 'Insufficient virtual-credit balance'; end if;

  ref := public._gen_ref('VT');
  insert into public.journal_entries(reference,entry_type,description,idempotency_key,created_by)
    values (ref,'transfer',left(_description,280),_idempotency_key,auth.uid()) returning id into eid;
  select id into lsrc from public.ledger_accounts where account_id=src.id;
  select id into ldst from public.ledger_accounts where account_id=dst.id;
  insert into public.journal_postings(entry_id,ledger_account_id,amount) values (eid,lsrc,-_amount),(eid,ldst,_amount);
  update public.accounts set balance=balance-_amount where id=src.id;
  update public.accounts set balance=balance+_amount where id=dst.id;

  select string_agg(p.full_name,' & ') into sname from public.account_owners o join public.profiles p on p.id=o.user_id where o.account_id=src.id;
  select string_agg(p.full_name,' & ') into dname from public.account_owners o join public.profiles p on p.id=o.user_id where o.account_id=dst.id;
  insert into public.transactions(entry_id,reference,account_id,tx_type,amount,balance_after,counterparty_name,counterparty_account,description)
  values (eid,ref,src.id,'transfer_out',-_amount,src.balance-_amount,dname,dst.account_number,left(_description,280)),
         (eid,ref,dst.id,'transfer_in',_amount,dst.balance+_amount,sname,src.account_number,left(_description,280));
  insert into public.notifications(user_id,kind,title,body)
    select o.user_id,'transfer_out','Outgoing transfer',to_char(_amount,'FM999,999,990.00')||' virtual credits sent to '||dname||' ('||ref||')' from public.account_owners o where o.account_id=src.id;
  insert into public.notifications(user_id,kind,title,body)
    select o.user_id,'transfer_in','Incoming transfer',to_char(_amount,'FM999,999,990.00')||' virtual credits received from '||sname||' ('||ref||')' from public.account_owners o where o.account_id=dst.id;
  perform public._audit('transfer', ref, jsonb_build_object('from',src.account_number,'to',dst.account_number,'amount',_amount));
  return ref;
end $$;

-- CARDS
create or replace function public.request_card(_account uuid, _tier card_tier)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; acc record;
begin
  if not public.is_account_owner(_account) then raise exception 'Not permitted'; end if;
  select * into acc from public.accounts where id=_account;
  if acc.status<>'active' then raise exception 'Account must be active'; end if;
  if _tier='joint' and acc.kind<>'joint' then raise exception 'Joint cards require a joint account'; end if;
  if (select count(*) from public.virtual_cards where user_id=auth.uid() and status in ('requested','active','locked')) >= 8 then raise exception 'Card limit reached'; end if;
  insert into public.virtual_cards(account_id,user_id,tier,cardholder_name,masked_identifier,expires)
  values (_account,auth.uid(),_tier,(select upper(full_name) from public.profiles where id=auth.uid()),
    'VLC •••• ' || lpad((floor(random()*10000))::int::text,4,'0'),
    to_char(now() + interval '4 years','MM/YY'))
  returning id into cid;
  perform public._notify(auth.uid(),'card','Card requested','Your '||_tier||' virtual card mockup request is pending review.');
  perform public._audit('card.request', cid::text, jsonb_build_object('tier',_tier));
  return cid;
end $$;

create or replace function public.set_card_lock(_card uuid, _locked boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.virtual_cards set status = case when _locked then 'locked'::card_status else 'active'::card_status end
   where id=_card and user_id=auth.uid() and status in ('active','locked');
  if not found then raise exception 'Card cannot be changed'; end if;
  perform public._notify(auth.uid(),'security', case when _locked then 'Card locked' else 'Card unlocked' end, 'Your virtual card mockup status changed.');
  perform public._audit('card.lock', _card::text, jsonb_build_object('locked',_locked));
end $$;

-- ADMIN RPCs
create or replace function public.claim_first_admin()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if coalesce(auth.jwt()->>'aal','') <> 'aal2' then raise exception 'Enable and verify two-factor authentication first'; end if;
  perform pg_advisory_xact_lock(424242);
  if exists(select 1 from public.user_roles where role='admin') then raise exception 'An administrator already exists'; end if;
  insert into public.user_roles(user_id,role) values (auth.uid(),'admin');
  perform public._audit('admin.bootstrap', auth.uid()::text, '{}');
  return true;
end $$;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.user_roles where role='admin') $$;

create or replace function public._require_admin() returns void language plpgsql stable security definer set search_path = public as $$
begin if not public.is_admin_mfa() then raise exception 'Administrator with verified MFA required'; end if; end $$;

create or replace function public.admin_set_account_status(_account uuid, _status account_status)
returns void language plpgsql security definer set search_path = public as $$
declare acc record;
begin
  perform public._require_admin();
  select * into acc from public.accounts where id=_account;
  if acc is null then raise exception 'Account not found'; end if;
  if _status='active' and acc.kind='joint' and (select count(*) from public.account_owners where account_id=_account) < 2 then
    raise exception 'Joint account needs at least two confirmed owners before approval'; end if;
  update public.accounts set status=_status where id=_account;
  insert into public.notifications(user_id,kind,title,body)
    select user_id, case when _status='active' then 'approval' else 'restriction' end,
      case when _status='active' then 'Account active' when _status='suspended' then 'Account restricted' else 'Account status updated' end,
      'Account '||acc.account_number||' is now '||_status||'.' from public.account_owners where account_id=_account;
  perform public._audit('admin.account_status', acc.account_number, jsonb_build_object('from',acc.status,'to',_status));
end $$;

create or replace function public.admin_adjust_credits(_account uuid, _amount numeric, _reason text, _idempotency_key text)
returns text language plpgsql security definer set search_path = public as $$
declare acc record; eid uuid; ref text; existing text; lacc uuid; lres uuid; t text;
begin
  perform public._require_admin();
  if _idempotency_key is null or length(_idempotency_key)<8 then raise exception 'Missing idempotency key'; end if;
  select reference into existing from public.journal_entries where idempotency_key=_idempotency_key;
  if existing is not null then return existing; end if;
  if _amount is null or _amount=0 or _amount<>round(_amount,2) or abs(_amount) > 10000000 then raise exception 'Invalid amount'; end if;
  if _reason is null or length(trim(_reason))<3 then raise exception 'A reason is required'; end if;
  select * into acc from public.accounts where id=_account for update;
  if acc is null then raise exception 'Account not found'; end if;
  if acc.status not in ('active','suspended') then raise exception 'Account is not open'; end if;
  if acc.balance + _amount < 0 then raise exception 'Deduction exceeds available balance'; end if;
  t := case when _amount>0 then 'credit_allocation' else 'credit_deduction' end;
  ref := public._gen_ref(case when _amount>0 then 'CA' else 'CD' end);
  insert into public.journal_entries(reference,entry_type,description,idempotency_key,created_by) values (ref,t,_reason,_idempotency_key,auth.uid()) returning id into eid;
  select id into lacc from public.ledger_accounts where account_id=acc.id;
  select id into lres from public.ledger_accounts where code='SYS-CREDIT-RESERVE';
  insert into public.journal_postings(entry_id,ledger_account_id,amount) values (eid,lacc,_amount),(eid,lres,-_amount);
  update public.accounts set balance=balance+_amount where id=acc.id;
  insert into public.credit_adjustments(reference,account_id,amount,reason,admin_id) values (ref,acc.id,_amount,_reason,auth.uid());
  insert into public.transactions(entry_id,reference,account_id,tx_type,amount,balance_after,counterparty_name,description)
    values (eid,ref,acc.id,t,_amount,acc.balance+_amount,'Veloce Credit Management',_reason);
  insert into public.notifications(user_id,kind,title,body)
    select user_id,'credit', case when _amount>0 then 'Virtual credits allocated' else 'Virtual credits deducted' end,
      to_char(abs(_amount),'FM999,999,990.00')||' virtual credits '||case when _amount>0 then 'added to' else 'deducted from' end||' '||acc.account_number||' ('||ref||')'
    from public.account_owners where account_id=acc.id;
  perform public._audit('admin.credit_adjustment', ref, jsonb_build_object('account',acc.account_number,'amount',_amount,'reason',_reason));
  return ref;
end $$;

create or replace function public.admin_set_card_status(_card uuid, _status card_status)
returns void language plpgsql security definer set search_path = public as $$
declare c record;
begin
  perform public._require_admin();
  update public.virtual_cards set status=_status where id=_card returning * into c;
  if c is null then raise exception 'Card not found'; end if;
  perform public._notify(c.user_id,'card','Card '||_status,'Your '||c.tier||' virtual card mockup is now '||_status||'.');
  perform public._audit('admin.card_status', _card::text, jsonb_build_object('status',_status));
end $$;

create or replace function public.admin_resolve_support(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  update public.support_requests set status='resolved' where id=_id;
  perform public._audit('admin.support_resolve', _id::text, '{}');
end $$;

-- lock down helper functions from direct calls
revoke execute on function public._notify(uuid,text,text,text) from public, anon, authenticated;
revoke execute on function public._audit(text,text,jsonb) from public, anon, authenticated;
revoke execute on function public._create_account(account_kind,text,uuid,account_status) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on all functions in schema public from anon;
grant execute on function public.has_role(uuid,app_role) to authenticated;
