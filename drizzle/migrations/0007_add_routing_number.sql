alter table public.accounts add column routing_number text;

create or replace function public._new_routing_number()
returns text language plpgsql volatile set search_path = public as $$
declare n text;
begin
  loop
    n := '0710' || lpad((floor(random()*100000))::bigint::text, 5, '0');
    exit when not exists (select 1 from public.accounts where routing_number=n);
  end loop;
  return n;
end $$;

update public.accounts set routing_number = public._new_routing_number() where routing_number is null;

alter table public.accounts alter column routing_number set not null;
alter table public.accounts alter column routing_number set default public._new_routing_number();
alter table public.accounts add constraint accounts_routing_number_unique unique (routing_number);

create or replace function public._create_account(_kind account_kind, _nickname text, _owner uuid, _status account_status)
returns uuid language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  insert into public.accounts(account_number,routing_number,nickname,kind,status,created_by)
  values (public._new_account_number(), public._new_routing_number(), coalesce(nullif(trim(_nickname),''), case when _kind='joint' then 'Joint Account' else 'Individual Account' end), _kind, _status, _owner)
  returning id into aid;
  insert into public.account_owners(account_id,user_id,is_primary) values (aid,_owner,true);
  insert into public.ledger_accounts(code,name,account_id) values ('CUST-'||aid::text,'Customer account',aid);
  return aid;
end $$;