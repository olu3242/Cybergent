import { describe, expect, it } from "vitest";
import { PERSONAS, DEFAULT_ACCENT } from "@/lib/personas";
import { contrast, SURFACES } from "@/lib/contrast";

describe("persona accents", () => {
  it("all eight accents meet WCAG AA (4.5:1) on every dark surface and under button text", () => {
    expect(PERSONAS).toHaveLength(8);
    for (const p of [...PERSONAS.map((x) => x.accent.color), DEFAULT_ACCENT])
      for (const s of Object.values(SURFACES)) expect(contrast(p, s)).toBeGreaterThanOrEqual(4.5);
  });
});
