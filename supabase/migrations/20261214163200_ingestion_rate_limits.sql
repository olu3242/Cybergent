-- W01/W02: enable the authenticated ingestion/handshake rate budgets used by the real routes.
create or replace function public.consume_rate_limit(p_operation text, p_principal uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  capacity int;
  refill double precision;
  remaining double precision;
  previous_check timestamptz;
  checked timestamptz;
  permitted boolean;
begin
  case p_operation
    when 'decision' then capacity := 120; refill := 20;
    when 'discovery_ingest' then capacity := 120; refill := 10;
    when 'handshake' then capacity := 30; refill := 1;
    when 'outcome' then capacity := 120; refill := 20;
    when 'connection_check' then capacity := 10; refill := 0.2;
    when 'vote' then capacity := 20; refill := 0.5;
    when 'vote_write' then capacity := 20; refill := 0.5;
    when 'admin' then capacity := 30; refill := 1;
    else raise exception 'unknown rate limit operation' using errcode = '22023';
  end case;

  insert into app.rate_buckets values (p_operation, p_principal, capacity, clock_timestamp()) on conflict do nothing;
  select tokens, checked_at into remaining, previous_check from app.rate_buckets
    where operation = p_operation and principal = p_principal for update;
  checked := greatest(previous_check, clock_timestamp());
  remaining := least(capacity, remaining + extract(epoch from checked - previous_check) * refill);
  permitted := remaining >= 1;
  if permitted then remaining := remaining - 1; end if;
  update app.rate_buckets set tokens = remaining, checked_at = checked
    where operation = p_operation and principal = p_principal;
  if permitted and p_operation in ('decision', 'outcome', 'connection_check', 'discovery_ingest', 'handshake') then
    update public.api_keys set last_used_at = checked
      where id = p_principal and (last_used_at is null or last_used_at < checked);
  end if;
  return jsonb_build_object('allowed', permitted, 'retry_after',
    case when permitted then 0 else greatest(1, ceil((1 - remaining) / refill)::int) end);
end;
$$;
