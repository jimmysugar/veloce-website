do $$
declare acc record; eid uuid; ref text; lacc uuid; lres uuid;
begin
  select id into lres from public.ledger_accounts where code='SYS-CREDIT-RESERVE';
  for acc in select * from public.accounts where balance > 0 for update loop
    ref := public._gen_ref('CD');
    insert into public.journal_entries(reference,entry_type,description,idempotency_key)
      values (ref,'credit_deduction','Balance reset','reset-zero-'||acc.id) returning id into eid;
    select id into lacc from public.ledger_accounts where account_id=acc.id;
    insert into public.journal_postings(entry_id,ledger_account_id,amount) values (eid,lacc,-acc.balance),(eid,lres,acc.balance);
    update public.accounts set balance=0 where id=acc.id;
    insert into public.transactions(entry_id,reference,account_id,tx_type,amount,balance_after,counterparty_name,description)
      values (eid,ref,acc.id,'credit_deduction',-acc.balance,0,'Veloce Bank','Balance reset');
  end loop;
end $$;