-- End-user data access uses table DML with RLS and approved RPCs. Structural
-- privileges belong to the application owner, including on future relations.
do $guard$
declare
  application_owner oid := (select relowner from pg_catalog.pg_class where oid = 'public.workspaces'::regclass);
  structural text := 'TRUNCATE, TRIGGER, REFERENCES';
  relation record;
begin
  if current_setting('server_version_num')::integer >= 170000 then
    structural := structural || ', MAINTAIN';
  end if;

  execute format(
    'alter default privileges for role %I in schema app, public revoke %s on tables from public, anon, authenticated',
    pg_get_userbyid(application_owner), structural
  );
  -- A global or inherited default can survive a schema-scoped REVOKE. Abort in
  -- that case so the owner can reconcile it without changing unrelated schemas.
  if exists (
    select 1 from pg_catalog.pg_default_acl d
    cross join lateral pg_catalog.aclexplode(d.defaclacl) a
    where d.defaclrole = application_owner and d.defaclobjtype = 'r'
      and d.defaclnamespace in (0, 'app'::regnamespace, 'public'::regnamespace)
      and a.privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES', 'MAINTAIN')
      and case when a.grantee = 0 then true else
        pg_has_role('anon', a.grantee, 'USAGE') or pg_has_role('authenticated', a.grantee, 'USAGE') end
  ) then
    raise exception 'Application owner has unresolved structural default privileges for end users';
  end if;

  for relation in
    select c.oid, n.nspname, c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where c.relowner = application_owner and n.nspname in ('app', 'public')
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and not exists (
        select 1 from pg_catalog.pg_depend d where d.classid = 'pg_class'::regclass
          and d.objid = c.oid and d.refclassid = 'pg_extension'::regclass and d.deptype = 'e'
      )
    order by n.nspname, c.relname
  loop
    -- REVOKE removes corresponding column REFERENCES and grant options. Its
    -- default RESTRICT behavior preserves dependent grants for owner review.
    execute format('revoke %s on table %I.%I from public, anon, authenticated',
                   structural, relation.nspname, relation.relname);
    if has_table_privilege('anon', relation.oid, structural)
      or has_table_privilege('authenticated', relation.oid, structural)
      or has_any_column_privilege('anon', relation.oid, 'REFERENCES')
      or has_any_column_privilege('authenticated', relation.oid, 'REFERENCES') then
      raise exception 'Unresolved end-user structural privileges on %.%', relation.nspname, relation.relname;
    end if;
  end loop;
end
$guard$;
