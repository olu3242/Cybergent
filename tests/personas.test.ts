import { describe, expect, it } from "vitest";
import { PERSONAS, DEFAULT_ACCENT } from "@/lib/personas";
import { contrast, mix, SURFACES } from "@/lib/contrast";
import { directionC } from "@/lib/theme";

describe("persona accents", () => {
  it("all eight accents meet WCAG AA (4.5:1) on light surfaces, tinted selections and white button text", () => {
    expect(PERSONAS).toHaveLength(8);
    for (const p of [...PERSONAS.map((x) => x.accent.color), DEFAULT_ACCENT])
      for (const s of Object.values(SURFACES)) {
        expect(contrast(p, s)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p, mix(s, p, 0.10))).toBeGreaterThanOrEqual(4.5);
      }
  });
  it("semantic labels retain AA on their tinted chips and light app surfaces", () => {
    for (const tone of Object.values(directionC.status)) for (const surface of [directionC.void, directionC.surface, directionC.raised]) {
      expect(contrast(tone, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tone, mix(surface, tone, 0.15))).toBeGreaterThanOrEqual(4.5);
    }
    for (const ink of [directionC.ink, directionC.muted, directionC.faint]) for (const surface of [directionC.void, directionC.surface, directionC.raised]) expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.5);
  });
});
