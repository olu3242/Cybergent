import { describe, expect, it } from "vitest";
import { isPrivateAddress, tokenFingerprint } from "@/lib/identity/handshake";

describe("external cryptographic handshake guards", () => {
  it("rejects private and loopback JWKS address classes", () => {
    expect(isPrivateAddress("127.0.0.1")).toBe(true);
    expect(isPrivateAddress("10.0.0.8")).toBe(true);
    expect(isPrivateAddress("192.168.1.2")).toBe(true);
    expect(isPrivateAddress("172.20.0.4")).toBe(true);
    expect(isPrivateAddress("fd12::1")).toBe(true);
    expect(isPrivateAddress("203.0.113.8")).toBe(false);
  });

  it("creates stable non-secret JWT fingerprints", async () => {
    const fingerprint = await tokenFingerprint("header.payload.signature");
    expect(fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(await tokenFingerprint("header.payload.signature")).toBe(fingerprint);
  });
});
