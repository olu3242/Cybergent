-- A successful checkpoint may leave its step scheduled. Accept the separate
-- counter on new ticks, preserving the existing journal and its historical rows.
do $migration$
declare
  definition text := pg_get_functiondef('public.finish_reliability_tick(uuid,jsonb)'::regprocedure);
  previous_list constant text := $old$('claimed','completed','retried','failed','fenced','unrecorded','deferred')$old$;
  current_list constant text := $new$('claimed','completed','rescheduled','retried','failed','fenced','unrecorded','deferred')$new$;
begin
  if cardinality(string_to_array(definition, previous_list)) <> 2 then
    raise exception 'Unexpected workflow counter contract in finish_reliability_tick';
  end if;
  execute replace(definition, previous_list, current_list);
end
$migration$;
