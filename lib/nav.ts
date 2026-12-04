export type ScreenKey =
  | "overview" | "setup" | "agents" | "verification" | "policies" | "approvals" | "automations"
  | "activity" | "incidents" | "notifications" | "evidence" | "integrations" | "keys" | "people";

export interface Screen { key: ScreenKey; title: string; group: "Workspace" | "Identity" | "Governance" | "Response" | "Assurance"; intro: string; }

export const SCREENS: Screen[] = [
  { key: "overview", group: "Workspace", title: "Security overview", intro: "See what needs attention across the agents and systems your business can observe." },
  { key: "setup", group: "Workspace", title: "Workspace setup", intro: "Choose a starting posture and see what is required before enabling enforcement." },
  { key: "agents", group: "Identity", title: "Agent registry", intro: "Register and maintain internal agents, and inventory external, shadow, and dormant agents with independent identity, scope, and posture labels." },
  { key: "verification", group: "Identity", title: "External verification", intro: "Review a partner handshake before granting access to protected business operations." },
  { key: "policies", group: "Governance", title: "Policies and guardrails", intro: "Set limits per business, choose operating modes, and define when people must review an action." },
  { key: "approvals", group: "Governance", title: "Approval inbox", intro: "Review the exact action, reason, expiry, and required approvers before deciding." },
  { key: "automations", group: "Governance", title: "Automations", intro: "Durable workflows that act on approvals and incidents. Each run records its steps, retries and evidence; none changes who may approve." },
  { key: "activity", group: "Response", title: "Activity timeline", intro: "Trace agent identity, request, policy decision, and downstream outcome with their evidence sources." },
  { key: "incidents", group: "Response", title: "Incidents and containment", intro: "Investigate alerts, contain affected access, and distinguish a local stop from provider confirmation." },
  { key: "notifications", group: "Response", title: "Notifications", intro: "Route approval, incident, and credential events to authorized people and verified external contacts." },
  { key: "evidence", group: "Assurance", title: "Audit and evidence", intro: "Review evidence quality, limitations, and redacted sharing before preparing an audit package." },
  { key: "integrations", group: "Assurance", title: "Integrations and coverage", intro: "Add and maintain connections, and see what each one can discover, verify, enforce, and confirm." },
  { key: "keys", group: "Assurance", title: "Gateway keys", intro: "Issue, rotate, and revoke the keys your API gateway or agent runtime uses to request decisions." },
  { key: "people", group: "Assurance", title: "People, roles, and security", intro: "Manage accountable roles, MFA readiness, and separation of duties for approvals and recovery." },
];

export const GROUPS = ["Workspace", "Identity", "Governance", "Response", "Assurance"] as const;
export const screen = (k: ScreenKey) => SCREENS.find((s) => s.key === k)!;
export const DEMO_SLUG = "demo";
