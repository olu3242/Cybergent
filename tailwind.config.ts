import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.25rem", screens: { "2xl": "1200px" } },
    extend: {
      colors: {
        void: "#05080F",
        surface: "#0A1120",
        raised: "#0F1A2E",
        line: "rgba(148,180,210,0.12)",
        ink: { DEFAULT: "#E7EFF7", muted: "#9AAEC2", faint: "#6A7E93" },
        mint: "#7FE6C3",
        ember: "#F0B46A",
        tide: "#6CC3CB",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        // Status palette: fixed for every persona. Always paired with a glyph and text.
        ok: "#5CD69B",
        bad: "#FF7A85",
        warn: "#F5B454",
        unk: "#B9A6FF",
        mute: "#9AACBA",
      },
      fontFamily: {
        head: ['"Bricolage Grotesque Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ['"Instrument Sans Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgb(var(--accent-rgb) / 0.25), 0 8px 40px -8px rgb(var(--accent-rgb) / 0.35)",
        card: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 20px 60px -30px rgba(0,0,0,0.8)",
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
