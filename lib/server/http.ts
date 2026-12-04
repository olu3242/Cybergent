import "server-only";
import { NextResponse } from "next/server";

export const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
export const problem = (status: number, error: string, extra?: Record<string, unknown>) => json({ error, ...extra }, status);

/** Map Postgres error codes raised by our SECURITY DEFINER functions to HTTP. */
export function fromPg(e: { code?: string; message: string }) {
  const map: Record<string, number> = {
    "28000": 401, "42501": 403, P0002: 404, P0001: 409, "23505": 409,
    "22023": 422, "22P02": 422, "22007": 422, "22008": 422, "23502": 422, "23503": 422, "23514": 422,
  };
  const status = map[e.code ?? ""];
  if (!status) console.error("[db] unmapped error", e.code); // message may carry data: log the code only
  return problem(status ?? 500, status ? e.message : "Internal error", { code: e.code === "23505" ? "DUPLICATE" : status === 409 ? "CONFLICT" : undefined });
}

/** CSRF defense in depth for cookie-authenticated JSON routes: JSON body and, when present, a same-host Origin. */
export function sameOrigin(req: Request) {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host")); } catch { return false; }
}
