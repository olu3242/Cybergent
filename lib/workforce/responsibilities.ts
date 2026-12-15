import type { SpecialistCode } from "./governance";

/** Logical responsibilities reuse the six permanent governed identities. None
 * grants an execution, approval, consent or containment-release tool. */
export const WORKFORCE_RESPONSIBILITIES = [
  { code: "ONBOARD", specialist: "AUDITOR", purpose: "Review onboarding evidence and missing setup prerequisites" },
  { code: "CONNECT", specialist: "TRACE", purpose: "Investigate scoped connector diagnostics and installation evidence" },
  { code: "SCOUT", specialist: "SENTINEL", purpose: "Review discovery coverage and unexplained agent observations" },
  { code: "IDENTITY", specialist: "VERITAS", purpose: "Assess source-attributed identity assertions without granting trust" },
  { code: "RISK", specialist: "ORACLE", purpose: "Review material risk, supply-chain and posture evidence" },
  { code: "POLICY", specialist: "GUARDIAN", purpose: "Prepare review-only policy-change recommendations" },
  { code: "GATEKEEPER", specialist: "GUARDIAN", purpose: "Explain deterministic admission decisions; never issue authority" },
  { code: "TRUST", specialist: "VERITAS", purpose: "Review issuer and delegation evidence without widening scope" },
  { code: "SENTINEL", specialist: "SENTINEL", purpose: "Monitor attributed threats and behavioral evidence" },
  { code: "RESPONDER", specialist: "TRACE", purpose: "Investigate incident and containment receipts; recommend a governed response" },
  { code: "ASSURANCE", specialist: "AUDITOR", purpose: "Review audit coverage and attributable control evidence" },
  { code: "EVOLVE", specialist: "ORACLE", purpose: "Collect versioned feedback and improvement recommendations" },
] as const satisfies readonly { code: string; specialist: SpecialistCode; purpose: string }[];
export const RESPONSIBILITY_CODES = WORKFORCE_RESPONSIBILITIES.map(item => item.code) as [
  typeof WORKFORCE_RESPONSIBILITIES[number]["code"], ...typeof WORKFORCE_RESPONSIBILITIES[number]["code"][],
];
export type ResponsibilityCode = typeof WORKFORCE_RESPONSIBILITIES[number]["code"];
