import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ status: 200, headers: {} as Record<string, string>, body: JSON.stringify({ keys: [{ kty: "RSA", n: "AQAB", e: "AQAB" }] }), addresses: [{ address: "1.1.1.1", family: 4 }], options: null as Record<string, unknown> | null, lookups: 0, requests: 0 }));
vi.mock("node:dns/promises", () => ({ lookup: vi.fn(async () => { state.lookups++; return state.addresses; }) }));
vi.mock("node:https", () => ({ request: (_url: URL, options: Record<string, unknown>, callback: (r: EventEmitter & { statusCode: number; headers: Record<string, string>; destroy: (error?: Error) => void }) => void) => {
  state.requests++; state.options = options;
  const req = new EventEmitter() as EventEmitter & { end: () => void; destroy: (error?: Error) => void };
  req.destroy = (error) => { if (error) req.emit("error", error); req.emit("close"); };
  req.end = () => queueMicrotask(() => {
    const res = new EventEmitter() as EventEmitter & { statusCode: number; headers: Record<string, string>; destroy: (error?: Error) => void };
    res.statusCode = state.status; res.headers = state.headers;
    res.destroy = (error) => { if (error) res.emit("error", error); req.emit("close"); };
    callback(res);
    if (state.status === 200) { res.emit("data", Buffer.from(state.body)); res.emit("end"); req.emit("close"); }
  });
  return req;
} }));
import { fetchTrustedJwks } from "@/lib/identity/handshake";

describe("JWKS transport security boundary (controlled transport)", () => {
  beforeEach(() => { state.status = 200; state.headers = {}; state.body = JSON.stringify({ keys: [{ kty: "RSA", n: "AQAB", e: "AQAB" }] }); state.addresses = [{ address: "1.1.1.1", family: 4 }]; state.options = null; state.lookups = 0; state.requests = 0; });
  it("pins the TLS connection to the inspected DNS answer and disables connection reuse", async () => {
    await fetchTrustedJwks("https://issuer.invalid/keys");
    expect(state.lookups).toBe(1); expect(state.options?.agent).toBe(false);
    const pinned = state.options?.lookup as (host: string, opts: object, cb: (error: Error | null, address: string, family: number) => void) => void;
    state.addresses = [{ address: "127.0.0.1", family: 4 }];
    pinned("issuer.invalid", {}, (error, address, family) => { expect(error).toBe(null); expect(address).toBe("1.1.1.1"); expect(family).toBe(4); });
    expect(state.lookups).toBe(1);
  });
  it("refuses a DNS answer set containing any private destination", async () => {
    state.addresses.push({ address: "10.0.0.1", family: 4 });
    await expect(fetchTrustedJwks("https://issuer.invalid/keys")).rejects.toThrow(/prohibited/);
    expect(state.requests).toBe(0);
  });
  it("refuses redirects rather than following an unvalidated target", async () => {
    state.status = 302; state.headers = { location: "https://127.0.0.1/private" };
    await expect(fetchTrustedJwks("https://issuer.invalid/keys")).rejects.toThrow(/redirects/);
    expect(state.requests).toBe(1);
  });
  it("bounds both announced and streamed JWKS response sizes", async () => {
    state.headers = { "content-length": "65537" };
    await expect(fetchTrustedJwks("https://issuer.invalid/keys")).rejects.toThrow(/large/);
    state.headers = {}; state.body = "a".repeat(65537);
    await expect(fetchTrustedJwks("https://issuer.invalid/keys")).rejects.toThrow(/large/);
  });
  it("fails safely on unavailable keys, compression and non-public key sets", async () => {
    state.status = 503;
    await expect(fetchTrustedJwks("https://issuer.invalid/keys")).rejects.toThrow();
    state.status = 200; state.headers = { "content-encoding": "gzip" };
    await expect(fetchTrustedJwks("https://issuer.invalid/keys")).rejects.toThrow();
    state.headers = {}; state.body = JSON.stringify({ keys: [{ kty: "oct", k: "secret" }] });
    await expect(fetchTrustedJwks("https://issuer.invalid/keys")).rejects.toThrow(/public JWKS/);
  });
  it("re-fetches keys on every handshake so old cached keys cannot mask rotation", async () => {
    await fetchTrustedJwks("https://issuer.invalid/keys"); await fetchTrustedJwks("https://issuer.invalid/keys");
    expect(state.lookups).toBe(2); expect(state.requests).toBe(2);
  });
});
