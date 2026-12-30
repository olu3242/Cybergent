# W06 audit and accountability operations

Status: local implementation and synthetic verification. Hosted recipients, production keys, independent historical anchors and external assurance remain unverified. Production remains NO-GO.

An owner, security administrator or auditor generates an internal or redacted report from the existing Evidence screen. The server collects tenant-scoped agent identity, ownership, organization evidence, credentials, delegations, external handshakes, posture assessments, decisions, approval votes and MFA timestamps, findings, incidents, Workflow OS executions, connector coverage and forensic evidence. The versioned control catalogue records advisory source mappings. Each source is bounded to 1,000 rows with exported/total/truncated metadata. A source error fails generation rather than substituting empty evidence. Large investigations must export narrower source records separately; a truncated package is not a complete reconstruction.

An ES256 manifest binds the complete canonical JSON payload to a tenant report ID, issuer, `kid`, audience `cybergents-audit`, type `cg-audit+jwt`, issuance and 24-hour expiry. Public keys are published by the passport JWKS endpoint. Report history is immutable. Download the signed JSON to verify integrity. The PDF is a printable summary containing coverage, control mappings, limitations and the payload digest; it is not separately signed and cannot replace the signed JSON.

Run independent verification with:

```powershell
node scripts/verify-audit.mjs report.json independently-trusted-jwks.json https://expected-issuer.example
```

Obtain the keyset through an independently authenticated administrator channel. Do not derive issuer trust from a package. Reject altered JSON, invalid signatures, expired signatures, wrong issuer/audience/type and missing or ambiguous keys. Existing hash-chain links support reconstruction but do not protect against a database superuser who recomputes the whole chain. A previously exported signature detects later package modification without the application signing key. Pre-export history and signing-key compromise require independent timestamping/anchoring and key custody review. Those controls are not configured or claimed complete.

External reports use a fixed allowlist of aggregate distributions, source coverage and public control guidance. They exclude private identities, workspace identifiers/names, principals, destinations, approval identities, payloads and free-text evidence. The owner can issue a bearer link for one already redacted report; expiry must be within seven days and cannot exceed report expiry. The UI defaults to 30 minutes. Only a hash of the 256-bit link token is stored. Share access requires a service-only lookup, checks revocation/expiry at every read and appends an access record. Owners can revoke links immediately. Links are credentials: disclose them only to the intended recipient through an approved channel. A downloaded copy cannot be recalled.

Evidence access records capture exports, reads, PDF downloads and share creation/revocation/reads. Tenant owners and auditors can inspect those records; platform administrator status alone does not grant tenant evidence access. Export collectors omit credential secrets and fingerprint material, and scrub sensitive fields defensively. Sensitive free-text source material should be reviewed before any internal export.

Only the tenant owner configures retention days and a reasoned legal hold. Policies are audited and visible. Automatic deletion of append-only forensic source records remains disabled, so configuration is not evidence of a purge. Before enabling physical deletion, approve archival verification, hold enforcement, independent anchoring and recovery. No liability, negligence, compliance determination or independent cybersecurity certification is produced by this feature.

Advisory standards reviewed on 2026-12-14:

- [NIST SP 800-207](https://csrc.nist.gov/pubs/sp/800/207/final): resources and ownership do not create implicit trust; authorization remains independently evaluated.
- [OWASP AI Agent Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html): deterministic authorization, scoped tools, prompt-injection defenses and security logging remain controls around AI output.
- [RFC 9449](https://www.rfc-editor.org/rfc/rfc9449.html): proof of possession constrains token use and does not itself establish delegated business authority.

Local evidence: eight tests in `tests/audit-package.test.ts` cover redaction, signatures, tampering, the standalone public-key verification CLI, PDF parseability, share authority, tenant isolation, share expiry/revocation, access auditing, legal holds and all 30 collector source queries against the migrated SQL schema. Sources include immutable assignment revisions/authorizations, runs, cumulative reservations, consent, independent finality attestations and specialist records. The authoritative final suite records the current backend-specific results. Database share tests use explicitly labeled signature fixtures; cryptographic signing and independent verification are tested separately. The collector contract adapter executes real SQL but does not exercise PostgREST transport. Collection records its start/end window and explicitly discloses separate source reads rather than claiming a transactionally consistent snapshot. A synthetic PDF preview was rendered with PyMuPDF and visually inspected without clipping or overlaps. No hosted recipient or live customer protection is implied.
