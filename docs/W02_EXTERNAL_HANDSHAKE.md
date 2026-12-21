# W02 external cryptographic handshake

Current implementation and local/CI/hosted/UAT evidence: [authoritative B01–B20 register](B01-B20_IMPLEMENTATION_REGISTER.md).

Implementation: migration `20261214161000_handshake_hardening.sql`, `lib/identity/handshake.ts`, `/api/v1/handshake`, `/api/v1/workspaces/:slug/issuers`, existing external verification screen.

Owners and security administrators administer tenant-scoped trusted issuers. Database RPCs recheck the human role; authenticated users cannot write issuer tables directly. Integration administrators can issue a `handshake:write` gateway key but cannot change issuer trust. The service role can read issuer configuration and call the cryptographic recording RPC; the server remains a trusted cryptographic verification boundary.

The issuer configuration specifies issuer, audience, HTTPS JWKS URI, permitted asymmetric algorithms, explicit delegated actions/resources, DPoP requirement and revision. Empty delegated scope verifies identity only. `ES256`, `RS256`, `PS256` and `EdDSA` are supported through JOSE. Credentials require `sub`, `jti`, `iat` and `exp`, expire without grace and must have been issued within an hour. Cryptographic identity establishes neither organizational assurance nor permission to execute.

Connection-bound handshake credentials additionally require their configured source to be active and able to verify identity. The source comes from immutable key metadata, not the request body. A new external identity is associated with that source; an existing identity cannot be moved to a different source by handshake. Explicit broad compatibility keys remain tenant-scoped and cannot access another tenant's issuers.

Where required, a `DPoP` header must contain a `dpop+jwt` proof signed by the public JWK bound through `cnf.jkt`. The proof binds the SHA-256 access-token hash, HTTP method, exact endpoint URL and a recent issuance time. Proof and credential replay identifiers are reserved atomically in PostgreSQL. Proofs and credentials cannot be reused. Configure the public endpoint URL consistently through reverse proxies; no forwarded request header can expand delegated authority.

Delegated authority must occur in the signed `cybergents_delegation` claim:

```json
{
  "principal": "Authorized operator",
  "representedPrincipal": "Represented business principal",
  "actions": ["load.assign"],
  "resources": ["loads"]
}
```

Optional request delegation must exactly match that signed claim. The database additionally restricts it to the issuer's explicitly configured authority. A child delegation must remain within its live, tenant-bound parent. Restricted or deep external delegation is refused pending a richer reviewed signed contract. Revocation and material parent changes recursively revoke child authority; parent expiration bounds child expiration. Discovery and cryptographic identity alone never generate a delegation.

External identity bindings use workspace, issuer and subject. Server-generated stable IDs cannot overwrite internal agents. Existing suspended/retired agents cannot reauthenticate into an active lifecycle. Revoked credentials are never revived by upsert. Every trust edit increments the issuer revision, invalidates earlier issuer credentials/delegations and refuses verification that raced the edit. Key rotation requires a fresh key fetch and fresh credential.

JWKS downloads resolve every address, reject prohibited IPv4/IPv6 and mapped addresses, and pin the connection to an inspected address while retaining hostname TLS verification. Only HTTPS port 443 is permitted. Credentials, query parameters, fragments, redirects, compression and private key material are refused. Downloads have a five-second deadline, 64 KiB response limit and 32-key limit. There is no process-global key cache; unavailable keys fail closed. Commercial identity providers remain separately unverified.

Local evidence is in `tests/handshake.test.ts`, `tests/handshake-fetch.test.ts`, `tests/handshake-db.e2e.test.ts` and `tests/handshake-route.e2e.test.ts`. Cryptographic tests sign real JOSE credentials and proofs. Transport tests are controlled fixtures. Route tests exercise actual API-key hashing, the real database rate limiter and recording RPC while replacing Supabase/JWKS network transport. Human sign-in and commercial issuer certification are not asserted.

The asymmetric verifier proves control of the configured signing key and signed claims. It does not prove the truth of organizational claims, absence of compromise, vendor reputation or complete business enforcement. Compromise of the trusted application service role or issuer administrator remains within the privileged attack model and requires independent operational controls and review.
