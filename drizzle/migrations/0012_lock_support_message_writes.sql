revoke all on public.support_messages from public, anon;
revoke insert, update, delete on public.support_messages from authenticated;
grant select on public.support_messages to authenticated;
grant all on public.support_messages to service_role;