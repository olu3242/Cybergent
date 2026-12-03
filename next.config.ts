import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Old static-prototype URLs keep working.
  async redirects() {
    const map: Record<string, string> = {
      "security-overview": "overview", "workspace-setup": "setup", "agent-registry": "agents", "agent-profile": "agents/AGT-104",
      "external-verification": "verification", "policies-guardrails": "policies", "approval-inbox": "approvals",
      "review-sensitive-action": "approvals/REQ-104", "activity-timeline": "activity", "incidents-containment": "incidents",
      notifications: "notifications", "audit-evidence": "evidence", "integrations-coverage": "integrations", "people-roles": "people", index: "overview",
    };
    return [
      { source: "/index.html", destination: "/", permanent: true },
      ...Object.entries(map).map(([from, to]) => ({ source: `/workspace/${from}.html`, destination: `/w/demo/${to}`, permanent: true })),
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
