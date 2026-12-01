create or replace function public.assert_balanced_journal() returns trigger language plpgsql security definer set search_path=public as $$
declare eid uuid; total numeric; legs integer;
begin
 if TG_TABLE_NAME='journal_entries' then eid:=(to_jsonb(new)->>'id')::uuid; else eid:=(to_jsonb(new)->>'entry_id')::uuid; end if;
 select coalesce(sum(amount),0),count(*) into total,legs from public.journal_postings where entry_id=eid;
 if total<>0 or legs<2 then raise exception 'Unbalanced journal entry'; end if;
 return new;
end $$;