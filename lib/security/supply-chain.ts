import { createHash } from "node:crypto";
import { z } from "zod";

const label = z.string().trim().min(1).max(300);
const purl = z.string().min(6).max(1000).regex(/^pkg:[a-z][a-z0-9.+-]*\/[^\s]+$/);
const exactVersion = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._+:-]{0,199}$/, "An exact component version is required; ranges are not supported");
const Component = z.object({ ref: label, name: label, version: exactVersion.nullable(), purl: purl.nullable() });
export type InventoryComponent = z.infer<typeof Component>;
const date = z.string().datetime({ offset: true });
export const SourceEvidence = z.object({ sourceId: z.string().uuid(), eventId: z.string().min(8).max(200), observedAt: date, expiresAt: date });
export const Vulnerability = z.object({
  id: label, title: z.string().trim().min(1).max(500), severity: z.enum(["low", "medium", "high", "critical"]),
  reference: z.url().max(1000).refine((url) => new URL(url).protocol === "https:"),
  affected: z.array(z.object({ purl, version: exactVersion }).strict()).min(1).max(100),
  withdrawn: z.boolean().default(false),
}).strict();

// This imports a bounded inventory subset, not full SPDX/CycloneDX certification.
// Only explicitly inventoried components and edges are retained; arbitrary BOM
// text, scripts, URLs and external references are never executed or fetched.
export function normalizeSbom(document: unknown) {
  if (!document || typeof document !== "object" || Array.isArray(document)) throw new Error("SBOM object required");
  const d = document as Record<string, unknown>;
  const components: InventoryComponent[] = [], dependencies: { ref: string; dependsOn: string[] }[] = [];
  let format: string;
  if (d.bomFormat === "CycloneDX" && ["1.5", "1.6", "1.7"].includes(String(d.specVersion))) {
    format = `CycloneDX-${d.specVersion}`;
    const visit = (items: unknown, depth: number) => {
      if (!Array.isArray(items) || depth > 5 || items.length + components.length > 500) throw new Error("SBOM component or nesting limit exceeded");
      for (const [index, value] of items.entries()) {
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid component");
        const c = value as Record<string, unknown>;
        components.push(Component.parse({ ref: c["bom-ref"] ?? c.purl ?? `${c.name}:${c.version ?? "unknown"}:${components.length + index}`, name: c.name, version: c.version ?? null, purl: c.purl ?? null }));
        if (c.components !== undefined) visit(c.components, depth + 1);
      }
    };
    visit(d.components, 0);
    if (d.dependencies !== undefined) {
      dependencies.push(...z.array(z.object({ ref: label, dependsOn: z.array(label).max(500).default([]) })).max(500).parse(d.dependencies));
    }
  } else if (["SPDX-2.2", "SPDX-2.3"].includes(String(d.spdxVersion))) {
    format = String(d.spdxVersion);
    const packages = z.array(z.object({ SPDXID: label, name: label, versionInfo: z.string().min(1).max(200).optional(), externalRefs: z.array(z.object({ referenceType: z.string(), referenceLocator: z.string() })).max(100).optional() })).min(1).max(500).parse(d.packages);
    for (const p of packages) components.push(Component.parse({ ref: p.SPDXID, name: p.name, version: p.versionInfo ?? null, purl: p.externalRefs?.find((r) => r.referenceType === "purl")?.referenceLocator ?? null }));
    if (d.relationships !== undefined) {
      for (const r of z.array(z.object({ spdxElementId: label, relationshipType: label, relatedSpdxElement: label })).max(2500).parse(d.relationships)) {
        if (r.relationshipType === "DEPENDS_ON") dependencies.push({ ref: r.spdxElementId, dependsOn: [r.relatedSpdxElement] });
      }
    }
  } else throw new Error("Supported inventory subsets: CycloneDX 1.5-1.7 JSON or SPDX 2.2-2.3 JSON");
  if (!components.length || components.length > 500 || new Set(components.map((c) => c.ref)).size !== components.length) throw new Error("SBOM requires 1-500 uniquely referenced components");
  const refs = new Set(components.map((c) => c.ref));
  // Document/root and external-package references are retained as visibility
  // limitations rather than being silently treated as inventoried components.
  const unresolved = dependencies.flatMap((d) => [d.ref, ...d.dependsOn]).filter((ref) => !refs.has(ref));
  return { format, components: components.sort((a, b) => a.ref.localeCompare(b.ref)), dependencies,
    limitations: [
      "Only the submitted inventory subset is assessed; inventory completeness is source reported.",
      "Vulnerability matching uses exact PURL and version; version ranges and unlisted components remain unassessed.",
      ...(components.some((c) => !c.purl || !c.version) ? ["Some components have no PURL or version and cannot be matched to exact-version intelligence."] : []),
      ...(unresolved.length ? [`${new Set(unresolved).size} dependency references are outside the imported inventory.`] : []),
    ],
  };
}
export const supplyChainDigest = (value: string) => createHash("sha256").update(value).digest("hex");
