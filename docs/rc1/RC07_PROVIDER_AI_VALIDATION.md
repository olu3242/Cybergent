# RC07 live issuer and governed-model validation

**Actual provider validation NOT RUN.** Hosted validation is owner-blocked. No production credential was decrypted, copied, used or activated; no model charges were incurred. Internal cryptographic/model fixtures remain separately labeled in the regression evidence. [External decisions](EXTERNAL_BLOCKERS.md) own the missing provider/account, scopes and cost limits.

## Identity provider record

| Check | Existing local engineering evidence | Required live evidence |
|---|---|---|
| Issuer trust/discovery | Reviewed tenant issuer configuration; exact issuer/audience/algorithm; public-key transport constraints | Approved issuer/account, actual discovery/configuration and ownership |
| Signature / DPoP | Actual JOSE signing/verification and sender-key/method/URL/token binding in controlled fixtures | Real provider token/proof and protected adapter refusal/allow records |
| JWKS / SSRF / rotation | Pinned validated HTTPS DNS/socket, bounded keys/bytes, no redirects; controlled rotation/outage tests | Provider key lifecycle, cache/rotation window and actual outage observations |
| Delegation / replay / revocation | Signed limited authority, atomic issuer-scoped replay, current revocation checks and narrow tenant bindings | Actual nonproduction provider issuance, signed scope and revocation evidence |

A real identity provider that cannot supply the required possession/delegation contract is not automatically compatible. Do not invent signed claims or weaken verification to obtain a successful integration. Identity alone never authorizes protected execution.

## Six specialist run sheets

| Identity | Existing bounded purpose | Live result / usage / reviewer |
|---|---|---|
| SENTINEL | Threat monitoring and behavioral evidence | NOT RUN / unmeasured / unassigned |
| VERITAS | Identity evidence and posture analysis | NOT RUN / unmeasured / unassigned |
| GUARDIAN | Policy and response recommendations | NOT RUN / unmeasured / unassigned |
| TRACE | Incident investigation and forensic summary | NOT RUN / unmeasured / unassigned |
| AUDITOR | Continuous cybersecurity assessment | NOT RUN / unmeasured / unassigned |
| ORACLE | Attributed threat intelligence/remediation | NOT RUN / unmeasured / unassigned |

The existing workflow calls `specialistHandler()` without a live Analyzer binding and uses deterministic fallback. The approved Analyzer seam is not proof that a model provider is operational. The separate I-WAY project has an encrypted OPENAI_API_KEY name in its configuration; that is neither access to its value nor authorization to use its account for Cybergents. Provider selection, a suitable nonproduction adapter/configuration through the existing seam, permitted evidence and cost limits are unresolved. No second policy/orchestration engine or unrestricted tool path is proposed.

After approval, record provider/model/version, exact source/deployment, persistent specialist identity, allowed tenant/evidence references, prompt/schema version, input/output tokens, provider request ID, latency, measured workflow cost and applicable price/version source. Use synthetic evidence only. Validate strict structured output, evidence citations, unsupported-claim rates, untrusted instruction resistance, denied tools, cross-tenant refusal, token/execution limits, human escalation, durable audit and real outage fallback. Independent humans own recommendations requiring action; model output cannot approve, execute, rotate credentials or bypass deterministic policy.

Current metrics: actual provider calls **0**; live tokens, latency and cost **not measured**; unsupported-recommendation rate on a real provider **not measured**. Controlled fixture evaluation counts are reported separately and do not close RC07.
