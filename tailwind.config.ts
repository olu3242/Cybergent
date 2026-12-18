import type { Config } from "tailwindcss";
import { directionC } from "./lib/theme";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.25rem", screens: { "2xl": "1200px" } },
    extend: {
      colors: {
        void: directionC.void,
        surface: directionC.surface,
        raised: directionC.raised,
        line: directionC.line,
        "field-line": directionC.field,
        ink: { DEFAULT: directionC.ink, muted: directionC.muted, faint: directionC.faint },
        navy: directionC.navy,
        "on-accent": directionC.onAccent,
        mint: "#7FE6C3",
        ember: "#F0B46A",
        tide: "#6CC3CB",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        // Status palette: fixed for every persona. Always paired with a glyph and text.
        ...directionC.status,
      },
      fontFamily: {
        head: ['"Bricolage Grotesque Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ['"Instrument Sans Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        glow: "0 1px 2px rgb(12 25 46 / 0.12), 0 3px 8px rgb(var(--accent-rgb) / 0.12)",
        card: "0 1px 2px rgba(12,25,46,0.04), 0 5px 18px -12px rgba(12,25,46,0.18)",
      },
      keyframes: {
        dash: { to: { strokeDashoffset: "-24" } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
      },
      animation: { dash: "dash 1.6s linear infinite", shimmer: "shimmer 8s linear infinite" },
    },
  },
  plugins: [],
} satisfies Config;
