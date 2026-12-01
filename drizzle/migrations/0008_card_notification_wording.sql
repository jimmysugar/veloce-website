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
  perform public._notify(auth.uid(),'card','Card requested','Your VC debit card is pending review.');
  perform public._audit('card.request', cid::text, jsonb_build_object('tier',_tier));
  return cid;
end $$;

create or replace function public.set_card_lock(_card uuid, _locked boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.virtual_cards set status = case when _locked then 'locked'::card_status else 'active'::card_status end
   where id=_card and user_id=auth.uid() and status in ('active','locked');
  if not found then raise exception 'Card cannot be changed'; end if;
  perform public._notify(auth.uid(),'security', case when _locked then 'Card locked' else 'Card unlocked' end, 'Your VC debit card status changed.');
  perform public._audit('card.lock', _card::text, jsonb_build_object('locked',_locked));
end $$;

create or replace function public.admin_set_card_status(_card uuid, _status card_status)
returns void language plpgsql security definer set search_path = public as $$
declare c record;
begin
  perform public._require_admin();
  update public.virtual_cards set status=_status where id=_card returning * into c;
  if c is null then raise exception 'Card not found'; end if;
  perform public._notify(c.user_id,'card','Card '||_status,'Your VC debit card is now '||_status||'.');
  perform public._audit('admin.card_status', _card::text, jsonb_build_object('status',_status));
end $$;