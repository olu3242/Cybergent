-- Idle rate buckets carry no state worth keeping: every operation refills to capacity in under a minute,
-- so a bucket untouched for a day is equivalent to a missing one. The scheduled job prunes them.
create index rate_buckets_checked_idx on app.rate_buckets (checked_at);

create function public.prune_rate_buckets() returns int
language plpgsql security definer set search_path = '' as $$
declare removed int;
begin
  delete from app.rate_buckets where checked_at < clock_timestamp() - interval '1 day';
  get diagnostics removed = row_count;
  return removed;
end $$;
revoke all on function public.prune_rate_buckets() from public, anon, authenticated;
grant execute on function public.prune_rate_buckets() to service_role;
