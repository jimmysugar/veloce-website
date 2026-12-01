create or replace function public._execute_transfer(_from uuid, _to_number text, _amount numeric, _description text, _idempotency_key text)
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
  perform 1 from public.accounts where id in (_from, dst.id) order by id for update;
  select * into src from public.accounts where id=_from;
  select * into dst from public.accounts where id=dst.id;
  if src.status<>'active' then raise exception 'Source account is not active'; end if;
  if dst.status<>'active' then raise exception 'Recipient account is not active'; end if;
  if src.dual_authorization and src.kind='joint' and _amount > 1000 then
    raise exception 'Dual authorization is enabled: transfers above 1,000 require co-owner approval (contact support)'; end if;
  if src.balance < _amount then raise exception 'Insufficient balance'; end if;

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
    select o.user_id,'transfer_out','Outgoing transfer','$'||to_char(_amount,'FM999,999,990.00')||' sent to '||dname||' ('||ref||')' from public.account_owners o where o.account_id=src.id;
  insert into public.notifications(user_id,kind,title,body)
    select o.user_id,'transfer_in','Incoming transfer','$'||to_char(_amount,'FM999,999,990.00')||' received from '||sname||' ('||ref||')' from public.account_owners o where o.account_id=dst.id;
  perform public._audit('transfer', ref, jsonb_build_object('from',src.account_number,'to',dst.account_number,'amount',_amount));
  return ref;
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
    select user_id,'credit', case when _amount>0 then 'Funds allocated' else 'Funds deducted' end,
      '$'||to_char(abs(_amount),'FM999,999,990.00')||' '||case when _amount>0 then 'added to' else 'deducted from' end||' '||acc.account_number||' ('||ref||')'
    from public.account_owners where account_id=acc.id;
  perform public._audit('admin.credit_adjustment', ref, jsonb_build_object('account',acc.account_number,'amount',_amount,'reason',_reason));
  return ref;
end $$;