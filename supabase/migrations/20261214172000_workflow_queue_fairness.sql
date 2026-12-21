-- W09: retain the existing Workflow OS leases/fencing and full batch capacity.
-- Round-robin workspace ranks prevent a flood from owning a batch. Persisted
-- claim times rotate equal-priority small batches; five-minute aging bounds
-- starvation even while a different tenant continually supplies urgent work.
alter table public.workflow_steps add column last_claimed_at timestamptz;
create index workflow_steps_workspace_claim_time on public.workflow_steps(workspace_id,last_claimed_at desc) where last_claimed_at is not null;
create index workflow_steps_workspace_due on public.workflow_steps(workspace_id,due_at,id) where status='scheduled';

create or replace function public.claim_workflow_steps(p_limit int default 10)
returns table(step_id uuid,lease_token uuid,run_id uuid,workspace_id uuid,definition_key text,step_key text,attempt int)
language plpgsql security definer set search_path='' as $$
declare item record;batch int:=greatest(1,least(coalesce(p_limit,10),50));now_at timestamptz:=clock_timestamp();
begin
 -- Recovery is also workspace-fair, bounded at the existing 100-row budget.
 for item in
  with expired as materialized (
   select s.id,row_number() over(partition by s.workspace_id order by s.lease_until,s.id) tenant_rank
   from public.workflow_steps s where s.status='leased' and s.lease_until<=now_at
  ) select s.id,s.run_id,s.attempts,s.max_attempts from expired q join public.workflow_steps s on s.id=q.id
   where s.status='leased' and s.lease_until<=now_at
   order by q.tenant_rank,s.lease_until,s.id limit 100 for update of s skip locked
 loop
  if item.attempts>=item.max_attempts then
   update public.workflow_steps set status='failed',lease=null,lease_until=null,finished_at=clock_timestamp(),last_error=coalesce(last_error,'lease_expired') where id=item.id;
   perform app.wf_settle_run(item.run_id);
  else
   update public.workflow_steps set status='scheduled',lease=null,lease_until=null,due_at=now_at,last_error=coalesce(last_error,'lease_expired') where id=item.id;
  end if;
 end loop;

 for item in
  with eligible as materialized (
   select s.id,s.run_id,s.workspace_id,s.step_key,s.due_at,s.created_at,r.definition_key,
    case
     when r.definition_key='incident_containment' and i.severity='critical' and i.status<>'closed' then 1
     when coalesce(req.expires_at,emergency.review_due_at)<=now_at+interval '5 minutes' then 2
     when r.definition_key='incident_containment' then 3
     when r.definition_key='security_assessment' then 4
     else 5
    end base_priority
   from public.workflow_steps s join public.workflow_runs r on r.id=s.run_id and r.workspace_id=s.workspace_id
   left join public.incidents i on r.definition_key='incident_containment' and i.id=r.subject_id and i.workspace_id=r.workspace_id
   left join public.action_requests req on r.subject_type='request' and req.id=r.subject_id and req.workspace_id=r.workspace_id
   left join public.emergency_authorizations emergency on r.definition_key='emergency_review' and emergency.id=r.subject_id and emergency.workspace_id=r.workspace_id
   where s.status='scheduled' and s.due_at<=now_at and r.status='running'
  ),tenant_service as materialized (
   select tenants.workspace_id,(select history.last_claimed_at from public.workflow_steps history where history.workspace_id=tenants.workspace_id and history.last_claimed_at is not null
    order by history.last_claimed_at desc limit 1) last_claimed_at from (select distinct e.workspace_id from eligible e) tenants
  ),prioritized as materialized (
   select e.*,service.last_claimed_at,
    case when e.due_at<=now_at-interval '5 minutes' and coalesce(service.last_claimed_at,'-infinity'::timestamptz)<=now_at-interval '30 seconds' then 0 else e.base_priority end priority
   from eligible e join tenant_service service on service.workspace_id=e.workspace_id
  ),ranked as materialized (
   select p.*,row_number() over(partition by p.workspace_id order by p.priority,p.due_at,p.created_at,p.id) tenant_rank from prioritized p
  ) select s.id,q.workspace_id ws,q.run_id rid,q.definition_key dk,q.step_key sk
   from ranked q join public.workflow_steps s on s.id=q.id
   where s.status='scheduled' and s.due_at<=now_at
   order by q.tenant_rank,q.priority,coalesce(q.last_claimed_at,'-infinity'::timestamptz),q.due_at,q.created_at,q.workspace_id,q.id
   limit batch for update of s skip locked
 loop
  update public.workflow_steps set status='leased',lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '2 minutes',
   last_claimed_at=clock_timestamp(),attempts=attempts+1
   where id=item.id returning id,lease,attempts into step_id,lease_token,attempt;
  run_id:=item.rid;workspace_id:=item.ws;definition_key:=item.dk;step_key:=item.sk;
  return next;
 end loop;
end $$;
