import { DETAIL_AGENT_SELECT, PASSPORT_AGENT_SELECT, REGISTRY_AGENT_SELECT } from "@/lib/data/agent-projections";

/** SQL equivalent of the bounded PostgREST agent reads, executed by each
 * fixture under its existing authenticated role and tenant policies. */
export function agentProjectionSql(select: string, agent: "b" | "agents") {
  if (![REGISTRY_AGENT_SELECT, DETAIL_AGENT_SELECT, PASSPORT_AGENT_SELECT].some(projection => select === projection)) return null;
  const parts = [
    `${agent}.*`,
    `(select jsonb_build_object('issuer_id',i.issuer_id,'subject',i.subject)
      from public.external_identity_bindings i where i.workspace_id=${agent}.workspace_id and i.agent_id=${agent}.id) external_identity_bindings`,
    `(select coalesce(jsonb_agg(jsonb_build_object('issuer_id',h.issuer_id,'subject',h.subject,'audience',h.audience,
      'identity_assurance',h.identity_assurance,'evidence',h.evidence,'token_fingerprint',h.token_fingerprint,
      'expires_at',h.expires_at,'revoked_at',h.revoked_at,'trusted_identity_issuers',jsonb_build_object(
      'status',i.status,'revoked_at',i.revoked_at,'revision',i.revision,'audience',i.audience))),'[]')
      from public.external_handshakes h left join public.trusted_identity_issuers i on i.workspace_id=h.workspace_id and i.id=h.issuer_id
      where h.workspace_id=${agent}.workspace_id and h.agent_id=${agent}.id) external_handshakes`,
  ];
  const credential = select === PASSPORT_AGENT_SELECT ? "to_jsonb(c)" :
    select === DETAIL_AGENT_SELECT ? "jsonb_build_object('id',c.id,'scope',c.scope,'kind',c.kind,'fingerprint',c.fingerprint,'expires_at',c.expires_at,'revoked_at',c.revoked_at)" :
      "jsonb_build_object('kind',c.kind,'fingerprint',c.fingerprint,'expires_at',c.expires_at,'revoked_at',c.revoked_at)";
  parts.push(`(select coalesce(jsonb_agg(${credential}),'[]') from public.agent_credentials c where c.workspace_id=${agent}.workspace_id and c.agent_id=${agent}.id) agent_credentials`);
  if (select !== REGISTRY_AGENT_SELECT) parts.push(`(select coalesce(jsonb_agg(d),'[]') from public.delegations d where d.workspace_id=${agent}.workspace_id and d.agent_id=${agent}.id) delegations`);
  if (select === PASSPORT_AGENT_SELECT) parts.push(`(select to_jsonb(o) from public.organizations o where o.workspace_id=${agent}.workspace_id and o.id=${agent}.organization_id) organizations`);
  else parts.push(`(select jsonb_build_object('name',c.name) from public.connections c where c.workspace_id=${agent}.workspace_id and c.id=${agent}.connection_id) connections`);
  return parts.join(",");
}
