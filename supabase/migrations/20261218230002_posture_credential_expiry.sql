-- A positive assessment's credential_current observation ends when its last
-- nonrevoked credential expires. Preserve every existing freshness deadline.
do $migration$
declare
  definition text := pg_get_functiondef('public.wf_security_assess(uuid,uuid)'::regprocedure);
  credential_check text := 'select exists(select 1 from public.agent_credentials where workspace_id=a.workspace_id and agent_id=a.id and revoked_at is null and expires_at>v_now) into v_credential;';
  default_deadline text := 'v_now+interval ''15 minutes''';
begin
  if strpos(definition, 'v_credential boolean;') = 0 or strpos(definition, credential_check) = 0
    or length(definition) - length(replace(definition, default_deadline, '')) <> 2 * length(default_deadline) then
    raise exception 'expected credential check and both assessment freshness deadlines';
  end if;
  definition := replace(definition, 'v_credential boolean;', 'v_credential boolean; v_credential_until timestamptz;');
  definition := replace(definition, credential_check, $body$
    select max(expires_at) into v_credential_until from public.agent_credentials
    where workspace_id=a.workspace_id and agent_id=a.id and revoked_at is null and expires_at>v_now;
    v_credential := v_credential_until is not null;$body$);
  -- PostgreSQL LEAST ignores a null credential deadline. A negative assessment
  -- keeps the normal bounded retry interval until new material triggers review.
  definition := replace(definition, default_deadline, 'least(' || default_deadline || ',v_credential_until)');
  execute definition;
end
$migration$;

-- Shorten still-current legacy pointers while keeping issued assessments immutable.
-- The existing due scheduler will refresh any pointer whose deadline has passed.
with current_windows as (
  select a.workspace_id, a.id, a.security_revision, coalesce(max(c.expires_at), statement_timestamp()) as credential_until
  from public.agents a
  join public.security_assessments s on s.workspace_id = a.workspace_id and s.agent_id = a.id
    and s.security_revision = a.security_revision and s.evidence->>'credential_current' = 'true'
  left join public.agent_credentials c on c.workspace_id = a.workspace_id and c.agent_id = a.id and c.revoked_at is null
  where a.posture_assessed_revision = a.security_revision and a.posture_valid_until > statement_timestamp()
  group by a.workspace_id, a.id, a.security_revision
)
update public.agents a set posture_valid_until = w.credential_until
from current_windows w
where a.workspace_id = w.workspace_id and a.id = w.id and a.security_revision = w.security_revision
  and a.posture_assessed_revision = a.security_revision and a.posture_valid_until > w.credential_until;
