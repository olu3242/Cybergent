// Each read takes one tenant-scoped snapshot of the verifier's receipts, issuer
// configuration, binding, and credentials. The composite FK hints disambiguate
// these joins from the single-column legacy relationships.
const externalIdentity = "external_identity_bindings(issuer_id,subject),external_handshakes!handshake_agent_same_ws(issuer_id,subject,audience,identity_assurance,evidence,token_fingerprint,expires_at,revoked_at,trusted_identity_issuers!handshake_issuer_same_ws(status,revoked_at,revision,audience))";
const connection = "connections!agents_connection_same_ws(name)";
const delegations = "delegations!delegations_agent_same_ws(*)";
const credentials = "agent_credentials!agent_credentials_agent_same_ws";
export const REGISTRY_AGENT_SELECT = `*,${connection},${credentials}(kind,fingerprint,expires_at,revoked_at),${externalIdentity}` as const;
export const DETAIL_AGENT_SELECT = `*,${connection},${delegations},${credentials}(id,kind,scope,fingerprint,expires_at,revoked_at),${externalIdentity}` as const;
export const PASSPORT_AGENT_SELECT = `*,organizations!agents_org_same_ws(*),${delegations},${credentials}(*),${externalIdentity}` as const;
