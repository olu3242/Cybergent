-- B24: retain the boolean completion API while returning persisted outcomes to
-- the runtime. A retry request can exhaust its attempts and become a dead letter.
-- The existing function owns every lease, transition, backoff and run-settlement
-- check; this wrapper reads its result before that transaction releases locks.
create function public.complete_workflow_step_receipt(
 p_step uuid,p_lease uuid,p_result text,p_output jsonb default '{}',p_error text default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare recorded boolean;step public.workflow_steps;
begin
 recorded:=public.complete_workflow_step(p_step,p_lease,p_result,p_output,p_error);
 if recorded is distinct from true then
  return jsonb_build_object('version',1,'step_id',p_step,'recorded',false,'fenced',true,'state','fenced');
 end if;
 select * into step from public.workflow_steps where id=p_step;
 if step.id is null or step.status not in('scheduled','done','skipped','failed') then
  raise exception 'workflow completion state unavailable' using errcode='40001';
 end if;
 return jsonb_build_object('version',1,'step_id',step.id,'recorded',true,'fenced',false,'state',step.status,
  'retry_scheduled',step.status='scheduled','retry_exhausted',p_result='retry' and step.status='failed');
end $$;
revoke all on function public.complete_workflow_step_receipt(uuid,uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.complete_workflow_step_receipt(uuid,uuid,text,jsonb,text) to service_role;
