import { deriveAccent, rgbTriplet } from "./contrast";
import { directionC } from "./theme";
import type { WorkspaceRole } from "./engine/types";
import type { ScreenKey } from "./nav";

// Persona = appearance and emphasis only. It never grants or removes access: RLS and the API enforce permissions.
export interface Persona {
  key: string;
  label: string;
  base: string; // brand accent from the product spec
  summary: string;
  role: WorkspaceRole | null; // workspace role it corresponds to (platform admin is not a tenant role)
  screens: ScreenKey[];
}

const RAW: Persona[] = [
  { key: "platform-admin", label: "Platform Administrator", base: "#475569", role: null, summary: "Tenants, integration health, platform security. No tenant evidence access by default.", screens: ["setup", "integrations", "people"] },
  { key: "owner", label: "Business Owner", base: "#1D4ED8", role: "owner", summary: "Organization posture, policies, approvals and audit packages.", screens: ["overview", "policies", "approvals", "evidence"] },
  { key: "security-admin", label: "Security Administrator", base: "#0369A1", role: "security_admin", summary: "Agent inventory, policies, automations, containment and incidents.", screens: ["agents", "policies", "automations", "incidents", "integrations"] },
  { key: "analyst", label: "Security Analyst", base: "#4F46E5", role: "analyst", summary: "Investigate events, analyze evidence, remediate incidents.", screens: ["activity", "incidents", "evidence", "overview"] },
  { key: "approver", label: "Business Approver", base: "#BE185D", role: "approver", summary: "Decide exact requests with MFA; see approval history.", screens: ["approvals", "notifications"] },
  { key: "integration-admin", label: "Integration Administrator", base: "#C2410C", role: "integration_admin", summary: "Connected systems, identity issuers, discovery sources and health.", screens: ["integrations", "keys", "setup", "verification"] },
  { key: "auditor", label: "Auditor", base: "#374151", role: "auditor", summary: "Read-only access to authorized evidence, findings and reports.", screens: ["evidence", "activity", "policies", "integrations", "people"] },
  { key: "external-owner", label: "External Agent Owner or Provider", base: "#7E22CE", role: "external_contact", summary: "Your agent's profile, verification requests and explicitly shared case updates.", screens: ["verification", "notifications", "incidents"] },
];

export const DEFAULT_ACCENT = directionC.accent;
export const PERSONAS = RAW.map((p) => ({ ...p, accent: deriveAccent(p.base) }));
export type ResolvedPersona = (typeof PERSONAS)[number];
export const PERSONA_COOKIE = "cg-persona";

export const findPersona = (key?: string | null) => PERSONAS.find((p) => p.key === key) ?? null;

/** CSS custom properties for a persona (or the brand default). */
export function accentVars(p: ResolvedPersona | null): Record<string, string> {
  const c = p?.accent.color ?? DEFAULT_ACCENT;
  return { "--accent": c, "--accent-rgb": rgbTriplet(c) };
}
