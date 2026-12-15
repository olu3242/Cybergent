-- Staging-only scheduler setup. NOT a migration: pg_cron/pg_net are environment features, and the local
-- PGlite test database does not have them. Idempotent: safe to re-run (cron.schedule upserts by name).
-- Historical application to fnihmhirznwmvdvbmkbe was reported on 2026-12-04;
-- that project is now inaccessible. This is a prepared package, NOT authorization
-- to execute it. Dedicated Cybergents project/account selection and hosted GO are
-- required first. Never use I-WAY-UAT or another application's infrastructure.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;  -- not public: keeps the Data API surface clean

-- Bearer for POST /api/internal/reliability, generated inside the database so it never passes through a
-- client. An operator copies it from Supabase Dashboard → Vault into CG_RELIABILITY_SECRET on the deployment.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cybergents_staging_scheduler_secret',
  'Bearer for POST /api/internal/reliability. Copy into CG_RELIABILITY_SECRET on the staging deployment.')
where not exists (select 1 from vault.secrets where name = 'cybergents_staging_scheduler_secret');

-- 1) Expiry and rate-bucket pruning run in the database: no network, no secret, independent of the app.
--    The app's vote-time check still refuses late votes if this job is delayed.
select cron.schedule('cybergents-staging-expiry', '* * * * *',
  $job$select public.expire_requests(); select public.prune_rate_buckets();$job$);

-- 2) Notification delivery runs in the app (it calls the mail provider). The job stays idle until the
--    operator stores the deployment URL in Vault:
--      select vault.create_secret('https://<staging-host>/api/internal/reliability', 'cybergents_staging_scheduler_url');
select cron.schedule('cybergents-staging-reliability', '* * * * *', $job$
  select net.http_post(
    url := endpoint.decrypted_secret,
    headers := jsonb_build_object('Authorization', 'Bearer ' || credential.decrypted_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  from vault.decrypted_secrets endpoint
  cross join vault.decrypted_secrets credential
  where endpoint.name = 'cybergents_staging_scheduler_url'
    and credential.name = 'cybergents_staging_scheduler_secret';
$job$);

-- Observe:  select j.jobname, d.status, d.return_message, d.start_time
--           from cron.job_run_details d join cron.job j using (jobid) order by d.start_time desc limit 10;
--           select id, status_code, error_msg, created from net._http_response order by created desc limit 10;
-- An enqueue or HTTP 200 alone does not prove operational readiness. Check the
-- authenticated runtime tick receipt/stage results and own-workspace Automations
-- view. The service returns 503 when required dependencies or work are degraded.
-- Stop:     select cron.unschedule('cybergents-staging-reliability'); select cron.unschedule('cybergents-staging-expiry');
