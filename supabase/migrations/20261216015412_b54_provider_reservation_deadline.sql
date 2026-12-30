-- B54: preserve the existing one-use reservation and worst-case budget holds.
-- The reserved call is an ordered dispatch, not downstream revocation proof.
do $$declare definition text;marker text;begin
 definition:=pg_get_functiondef('public.reserve_workforce_provider_call(uuid,uuid,text,text,text,text)'::regprocedure);
 marker:='call app.workforce_provider_calls;tokens bigint;cost bigint;';
 if strpos(definition,marker)=0 then raise exception 'Provider reservation declaration unavailable';end if;
 definition:=replace(definition,marker,marker||'authority_until timestamptz;');
 marker:='if p_adapter_version!~';
 if strpos(definition,marker)=0 then raise exception 'Provider reservation authority boundary unavailable';end if;
 definition:=replace(definition,marker,$guard$
 if not exists(select 1 from auth.users actor where actor.id=c.authorized_by
  and nullif(to_jsonb(actor)->>'deleted_at','') is null
  and coalesce(nullif(to_jsonb(actor)->>'banned_until','')::timestamptz,'-infinity'::timestamptz)<=clock_timestamp())
  or(r.context->>'requested_by' is not null and not exists(select 1 from auth.users actor where actor.id::text=r.context->>'requested_by'
   and nullif(to_jsonb(actor)->>'deleted_at','') is null
   and coalesce(nullif(to_jsonb(actor)->>'banned_until','')::timestamptz,'-infinity'::timestamptz)<=clock_timestamp()))
 then return jsonb_build_object('dispatch',false,'reason','provider_actor_unavailable');end if;
 authority_until:=least(step.lease_until,c.enabled_until);
 if r.context->>'request_origin' in('automatic_security_event','automatic_workforce_handoff') then
  select least(authority_until,policy.enabled_until) into authority_until
  from public.security_advisory_policies policy join auth.users actor on actor.id=policy.authorized_by
  where policy.workspace_id=r.workspace_id and policy.enabled
   and nullif(to_jsonb(actor)->>'deleted_at','') is null
   and coalesce(nullif(to_jsonb(actor)->>'banned_until','')::timestamptz,'-infinity'::timestamptz)<=clock_timestamp();
 end if;
 if authority_until is null or authority_until<=clock_timestamp() then return jsonb_build_object('dispatch',false,'reason','provider_authority_expired');end if;
 $guard$||marker);
 marker:='''timeout_ms'',c.timeout_ms);';
 if strpos(definition,marker)=0 then raise exception 'Provider reservation reply boundary unavailable';end if;
 definition:=replace(definition,marker,'''timeout_ms'',c.timeout_ms,''authority_until'',authority_until);');
 execute definition;
end $$;
-- CREATE OR REPLACE preserves the existing service-only EXECUTE ACL.
