import "server-only";
import { NextResponse } from "next/server";

export const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
export const problem = (status: number, error: string, extra?: Record<string, unknown>) => json({ error, ...extra }, status);

/** Map Postgres error codes raised by our SECURITY DEFINER functions to HTTP. */
export function fromPg(e: { code?: string; message: string }) {
  const map: Record<string, number> = { "28000": 401, "42501": 403, P0002: 404, P0001: 409, "23505": 409 };
  return problem(map[e.code ?? ""] ?? 500, map[e.code ?? ""] ? e.message : "Internal error");
}
