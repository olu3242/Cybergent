// WCAG 2.x contrast helpers. Persona accents stay AA on the Direction C light surfaces.
import { directionC } from "./theme";
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

export function luminance(h: string) {
  const [r, g, b] = hex(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const mix = (h: string, t: string, p: number) => { const a = hex(h), b = hex(t); return toHex(a.map((v, i) => v + (b[i]! - v) * p)); };
export const rgbTriplet = (h: string) => hex(h).join(" ");

/** Surfaces the accent must read on, and white text used on filled buttons. */
export const SURFACES = { void: directionC.void, surface: directionC.surface, raised: directionC.raised, onAccent: directionC.onAccent } as const;

export function deriveAccent(base: string, min = 4.5) {
  let c = base.toUpperCase(), steps = 0;
  const minimum = (x: string) => Math.min(...Object.values(SURFACES).flatMap((s) => [contrast(x, s), contrast(x, mix(s, x, 0.10))]));
  const passes = (x: string) => minimum(x) >= min;
  while (!passes(c) && steps < 60) { c = mix(c, "#000000", 0.05); steps++; }
  return { color: c, adjusted: c !== base.toUpperCase(), min: minimum(c) };
}
