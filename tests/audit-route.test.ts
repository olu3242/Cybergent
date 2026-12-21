// Synthetic route contracts: real redaction/signing, isolated user and service clients.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { exportJWK, generateKeyPair } from "jose";
import { passportKeys, passportPublicKeys } from "@/lib/identity/passport";
import { verifyAudit, type AuditData } from "@/lib/audit/package";

const mock = vi.hoisted(() => ({ server: vi.fn(), admin: vi.fn(), collect: vi.fn(), storageRpc: vi.fn(), userRpc: vi.fn(), pdf: vi.fn() }));
const state = vi.hoisted(() => ({ signingKeys: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: mock.server }));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: mock.admin }));
vi.mock("@/lib/server/protected-rate-limit", () => ({ protectRateLimit: async () => null }));
vi.mock("@/lib/env", () => ({ env: { get CG_PASSPORT_SIGNING_KEYS() { return state.signingKeys; }, NEXT_PUBLIC_SITE_URL: "https://audit.local.invalid" } }));
vi.mock("@/lib/audit/package", async (original) => ({ ...await original<typeof import("@/lib/audit/package")>(), collectAudit: mock.collect }));
vi.mock("@/lib/audit/pdf", () => ({ auditPdf: mock.pdf }));
import { GET, POST } from "@/app/api/v1/workspaces/[slug]/audit/route";

const actor = "79500000-0000-4000-8000-000000000001", workspace = "79500000-0000-4000-8000-000000000002";
const reportId = "79500000-0000-4000-8000-000000000003", legacyId = "79500000-0000-4000-8000-000000000004";
const params = () => ({ params: Promise.resolve({ slug: "synthetic-audit" }) });
const request = (body: unknown, headers: Record<string, string> = {}) => new Request("https://audit.local.invalid/api", {
  method: "POST", headers: { "content-type": "application/json", host: "audit.local.invalid", ...headers }, body: JSON.stringify(body),
});
const audit: AuditData = { type: "cybergents.accountability-audit", version: 1, generatedAt: "2026-12-14T00:00:00.000Z",
  workspace: { id: workspace, name: "Synthetic workspace" }, records: { decisions: [{ outcome: "blocked", principal: "private@example.test" }], agents: [], findings: [], incidents: [] },
  coverage: { decisions: { exported: 1, total: 1, truncated: false } }, controls: [], limitations: ["Synthetic fixture only"] };
type Query = { table: string; filters: [string, unknown][] };
let queries: Query[], role: string, reports: Record<string, unknown>[], client: Record<string, unknown>;

beforeAll(async () => {
  const pair = await generateKeyPair("ES256", { extractable: true });
  state.signingKeys = JSON.stringify({ activeKid: "route-fixture", keys: [{ ...await exportJWK(pair.privateKey), kid: "route-fixture" }] });
});

beforeEach(() => {
  vi.clearAllMocks();
  queries = []; role = "auditor";
  reports = [
    { id: reportId, workspace_id: workspace, version: 1, redacted: true, payload: { synthetic: true }, payload_hash: "a".repeat(64), signature: "controlled-fixture", kid: "route-fixture", expires_at: "2099-01-01T00:00:00Z", provenance: "server_generated_v1" },
    { id: legacyId, workspace_id: workspace, version: 1, redacted: true, payload: { private: "legacy-snapshot" }, payload_hash: "b".repeat(64), signature: "legacy-fixture", kid: "legacy-key", expires_at: "2099-01-01T00:00:00Z", provenance: null },
  ];
  client = { auth: { getUser: async () => ({ data: { user: { id: actor } } }) }, rpc: mock.userRpc, from: (table: string) => {
    const query: Query = { table, filters: [] }; queries.push(query);
    let columns = "*";
    const read = async () => {
      const rows: Record<string, unknown>[] = table === "workspaces" ? [{ id: workspace, name: "Synthetic workspace", slug: "synthetic-audit" }]
        : table === "memberships" ? [{ role, workspace_id: workspace, user_id: actor }]
          : table === "audit_reports" ? reports : [];
      const matching = rows.filter(row => query.filters.every(([key, value]) => row[key] === value));
      return { data: columns === "*" ? matching : matching.map(row => Object.fromEntries(columns.split(",").map(key => [key, row[key]]))), error: null };
    };
    const builder = { select: (selected: string) => { columns = selected; return builder; }, eq: (key: string, value: unknown) => { query.filters.push([key, value]); return builder; },
      order: () => builder, limit: () => builder,
      maybeSingle: async () => { const result = await read(); return { ...result, data: result.data[0] ?? null }; },
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => read().then(resolve, reject) };
    return builder;
  } };
  mock.server.mockResolvedValue(client);
  // The privileged client exposes no reads: collection/distribution must keep user RLS.
  mock.admin.mockReturnValue({ rpc: mock.storageRpc });
  mock.storageRpc.mockResolvedValue({ data: reportId, error: null });
  mock.userRpc.mockResolvedValue({ data: {}, error: null });
  mock.collect.mockResolvedValue(audit);
  mock.pdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
});

describe("trusted audit report storage route", () => {
  it.each(["owner", "security_admin", "auditor"])("lets %s export a server-collected, redacted and signed report through service storage", async (reviewerRole) => {
    role = reviewerRole;
    const response = await POST(request({ action: "generate", redacted: true, actor: legacyId, payload: { untrusted: "request snapshot" } }), params());
    expect(response.status, await response.clone().text()).toBe(201);
    const signed = await response.json();
    expect(mock.collect).toHaveBeenCalledWith(client, { id: workspace, name: "Synthetic workspace" });
    expect(signed.payload.distributions.decisions).toEqual({ blocked: 1 });
    expect(JSON.stringify(signed.payload)).not.toContain("private@example.test");
    expect(signed.payload).not.toHaveProperty("untrusted");
    await expect(verifyAudit(signed, { issuer: "https://audit.local.invalid", keys: passportPublicKeys(passportKeys(state.signingKeys)).keys })).resolves.toBeDefined();
    expect(mock.storageRpc).toHaveBeenCalledExactlyOnceWith("store_generated_audit_report", {
      p_workspace: workspace, p_actor: actor, p_id: signed.id, p_redacted: true, p_payload: signed.payload,
      p_payload_hash: signed.payloadHash, p_signature: signed.signature, p_kid: signed.kid, p_expires_at: signed.expiresAt,
    });
    expect(mock.userRpc).not.toHaveBeenCalled();
    expect(queries.every(query => !["audit_reports"].includes(query.table))).toBe(true);
  });

  it("returns atomic storage/logging failures instead of distributing an unstored export", async () => {
    mock.storageRpc.mockResolvedValue({ data: null, error: { code: "42501", message: "Authorized evidence reviewer required" } });
    const response = await POST(request({ action: "generate", redacted: true }), params());
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Authorized evidence reviewer required" });
    expect(mock.userRpc).not.toHaveBeenCalled();
  });

  it("fails closed before collection when trusted storage is unavailable", async () => {
    mock.admin.mockReturnValue(null);
    const response = await POST(request({ action: "generate", redacted: true }), params());
    expect(response.status).toBe(503);
    expect(mock.collect).not.toHaveBeenCalled();
    expect(mock.storageRpc).not.toHaveBeenCalled();
  });

  it.each(["", "&format=pdf"])("refuses legacy report distribution%s before access logging/rendering and leaves the snapshot unchanged", async (format) => {
    const before = JSON.stringify(reports[1]);
    const response = await GET(new Request(`https://audit.local.invalid/api?id=${legacyId}${format}`), params());
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "Report must be regenerated before distribution" });
    expect(mock.userRpc).not.toHaveBeenCalled();
    expect(mock.pdf).not.toHaveBeenCalled();
    expect(mock.admin).not.toHaveBeenCalled();
    expect(JSON.stringify(reports[1])).toBe(before);
  });

  it("lists only reports with server provenance using the authorized user's client", async () => {
    const response = await GET(new Request("https://audit.local.invalid/api"), params());
    expect(response.status).toBe(200);
    expect((await response.json()).reports.map((report: { id: string }) => report.id)).toEqual([reportId]);
    expect(queries.find(query => query.table === "audit_reports")?.filters).toEqual([["workspace_id", workspace], ["provenance", "server_generated_v1"]]);
    expect(mock.admin).not.toHaveBeenCalled();
  });

  it("reads a trusted report and records access using the authorized user's client", async () => {
    const response = await GET(new Request(`https://audit.local.invalid/api?id=${reportId}`), params());
    expect(response.status).toBe(200);
    expect((await response.json()).payload).toEqual({ synthetic: true });
    expect(mock.userRpc).toHaveBeenCalledExactlyOnceWith("record_evidence_access", { p_workspace: workspace, p_report: reportId, p_action: "read" });
    expect(mock.admin).not.toHaveBeenCalled();
  });

  it("rejects oversized streamed bodies and credential-bearing metadata before mutation", async () => {
    const oversized = await POST(request({ action: "generate", redacted: true, note: "x".repeat(200_000) }, { "content-length": "1" }), params());
    expect(oversized.status).toBe(422);
    const credentials = await POST(request({ action: "retention", days: 365, legalHold: true, reason: "Bearer reusable-credential" }), params());
    expect(credentials.status).toBe(422);
    expect(mock.userRpc).not.toHaveBeenCalled();
    expect(mock.storageRpc).not.toHaveBeenCalled();
    expect(mock.collect).not.toHaveBeenCalled();
  });
});
