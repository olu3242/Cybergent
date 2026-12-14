import { describe, expect, it } from "vitest";
import { normalizeSbom } from "@/lib/security/supply-chain";

describe("W03 bounded SBOM inventory import", () => {
  it("imports CycloneDX component identities, exact versions and dependency edges", () => {
    const result = normalizeSbom({ bomFormat: "CycloneDX", specVersion: "1.6", components: [{ "bom-ref": "a", name: "synthetic-lib", version: "1.0.0", purl: "pkg:npm/synthetic-lib@1.0.0", description: "Untrusted content never executed" }], dependencies: [{ ref: "a", dependsOn: ["external"] }] });
    expect(result.components).toEqual([{ ref: "a", name: "synthetic-lib", version: "1.0.0", purl: "pkg:npm/synthetic-lib@1.0.0" }]);
    expect(result.dependencies).toEqual([{ ref: "a", dependsOn: ["external"] }]);
    expect(result.limitations.some((l) => /outside/.test(l))).toBe(true);
  });
  it("imports SPDX package manager PURLs without fetching external references", () => {
    const result = normalizeSbom({ spdxVersion: "SPDX-2.3", packages: [{ SPDXID: "SPDXRef-1", name: "synthetic-lib", versionInfo: "2.0.0", externalRefs: [{ referenceType: "purl", referenceLocator: "pkg:npm/synthetic-lib@2.0.0" }] }], relationships: [] });
    expect(result.format).toBe("SPDX-2.3"); expect(result.components[0]?.purl).toBe("pkg:npm/synthetic-lib@2.0.0");
  });
  it("rejects duplicate identifiers, unsupported formats, excessive inventory and excessive nesting", () => {
    const component = { "bom-ref": "same", name: "synthetic-lib", version: "1.0.0" };
    expect(() => normalizeSbom({ bomFormat: "CycloneDX", specVersion: "1.6", components: [component, component] })).toThrow(/uniquely/);
    expect(() => normalizeSbom({ bomFormat: "Other", components: [] })).toThrow(/Supported/);
    expect(() => normalizeSbom({ bomFormat: "CycloneDX", specVersion: "1.6", components: Array.from({ length: 501 }, (_, n) => ({ ...component, "bom-ref": String(n) })) })).toThrow(/limit/);
    let nested: object = { ...component, "bom-ref": "leaf" };
    for (let n = 0; n < 7; n++) nested = { ...component, "bom-ref": String(n), components: [nested] };
    expect(() => normalizeSbom({ bomFormat: "CycloneDX", specVersion: "1.6", components: [nested] })).toThrow(/nesting/);
  });
  it("exposes unmatched components as visibility limitations", () => {
    const result = normalizeSbom({ bomFormat: "CycloneDX", specVersion: "1.7", components: [{ "bom-ref": "missing-version", name: "synthetic-lib" }] });
    expect(result.components[0]?.version).toBe(null); expect(result.components[0]?.purl).toBe(null);
    expect(result.limitations.some((l) => /cannot be matched/.test(l))).toBe(true);
  });
});
