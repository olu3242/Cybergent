import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { deploymentMode, previewUnavailable } from "@/lib/hosting/deployment-mode";

// Refreshes the Supabase session cookie on navigations to authenticated areas. No-op without Supabase.
export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (deploymentMode().restricted) {
    if (path.startsWith("/api/") && path !== "/api/health") return NextResponse.json(previewUnavailable, { status: 503, headers: { "cache-control": "no-store" } });
    if (path.startsWith("/auth/") || (path.startsWith("/w") && path !== "/w/demo" && !path.startsWith("/w/demo/"))) {
      return NextResponse.redirect(new URL("/login?state=preview-backend-disabled", req.url));
    }
    return NextResponse.next({ request: req });
  }
  // Additional preview API coverage must not add session-provider calls to
  // the normal agent gateway, health or public marketing endpoints.
  if (!path.startsWith("/w") && path !== "/onboarding" && !path.startsWith("/api/v1/workspaces/") && !path.startsWith("/auth/")) return NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let res = NextResponse.next({ request: req });
  if (!url || !key || req.nextUrl.pathname.startsWith("/w/demo")) return res;
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  await db.auth.getUser();
  return res;
}

export const config = { matcher: ["/w/:path*", "/onboarding", "/onboarding/:path*", "/api/:path*", "/auth/:path*"] };
