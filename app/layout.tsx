import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { PersonaProvider } from "@/components/persona";
import { env } from "@/lib/env";
import { accentVars, findPersona, PERSONA_COOKIE } from "@/lib/personas";

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
  title: { default: "Cybergents · Know which agent acted, what it was allowed to do, and what really happened", template: "%s · Cybergents" },
  description: "Cybergents is an AI agent security and accountability layer for small and midsize businesses: verify agents, limit their authority, require the right human approvals, contain incidents, and keep evidence you can trust.",
  openGraph: { type: "website", siteName: "Cybergents" },
};

export const viewport: Viewport = { themeColor: "#0C192E", colorScheme: "light" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const key = (await cookies()).get(PERSONA_COOKIE)?.value ?? null;
  const persona = findPersona(key);
  return (
    <html lang="en" data-persona={persona?.key} style={accentVars(persona) as React.CSSProperties}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-raised focus:px-4 focus:py-2">Skip to content</a>
        <PersonaProvider initial={persona?.key ?? null}>{children}</PersonaProvider>
      </body>
    </html>
  );
}
