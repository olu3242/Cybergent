-- Membership changes use the existing bounded SECURITY DEFINER functions.
-- Keep tenant reads, trusted service writes and revocation triggers intact.
revoke insert, update, delete on public.memberships from authenticated;
drop policy mem_write_ins on public.memberships;
drop policy mem_write_upd on public.memberships;
drop policy mem_write_del on public.memberships;
