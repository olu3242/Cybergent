import { describe, expect, it } from "vitest";
import { calculateJwkThumbprint, createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT } from "jose";
import { isPrivateAddress, tokenFingerprint, validateTrustedKeyUrl, verifiedDelegation, verifyProofOfPossession } from "@/lib/identity/handshake";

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

  it("rejects alternate IPv6, mapped IPv4, link-local and non-unicast destinations", () => {
    for (const address of ["0:0:0:0:0:0:0:1", "::ffff:127.0.0.1", "::ffff:7f00:1", "[::ffff:a00:1]", "fe90::1", "febe::1", "FC12::1", "64:ff9b::a00:1", "2002:7f00:1::", "100.64.0.1", "224.0.0.1", "255.255.255.255", "invalid"]) expect(isPrivateAddress(address), address).toBe(true);
    expect(isPrivateAddress("2606:4700:4700::1111")).toBe(false);
  });

  it("rejects unsafe URL syntax before network lookup", async () => {
    for (const url of ["https://127.0.0.1/keys", "https://[::ffff:127.0.0.1]/keys", "http://example.com/keys", "https://example.com:8443/keys", "https://user:pass@example.com/keys", "https://example.com/keys?url=x", "https://example.com/keys#keys"]) expect((await validateTrustedKeyUrl(url)).ok, url).toBe(false);
  });

  it("never derives authority from unsigned request fields", () => {
    const requested = { principal: "Operator", representedPrincipal: "Business principal", actions: ["load.assign"], resources: ["loads"] };
    expect(verifiedDelegation({}, undefined, [], [])).toBe(null);
    expect(() => verifiedDelegation({}, requested, ["load.assign"], ["loads"])).toThrow(/signed claims/);
    expect(() => verifiedDelegation({ cybergents_delegation: requested }, undefined, [], [])).toThrow(/issuer authority/);
    expect(() => verifiedDelegation({ cybergents_delegation: requested }, { ...requested, actions: ["load.delete"] }, ["load.assign"], ["loads"])).toThrow(/differs/);
    expect(verifiedDelegation({ cybergents_delegation: requested }, requested, ["load.assign"], ["loads"])?.represented_principal).toBe("Business principal");
  });

  it("verifies a controlled issuer signature while enforcing audience, issuer, algorithms and expiry", async () => {
    const { publicKey, privateKey } = await generateKeyPair("ES256"), jwk = await exportJWK(publicKey);
    const resolve = createLocalJWKSet({ keys: [{ ...jwk, kid: "rotation-1", alg: "ES256" }] });
    const token = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: "rotation-1" }).setSubject("synthetic-agent").setJti("credential-1").setIssuedAt().setIssuer("https://controlled.invalid").setAudience("cybergents").setExpirationTime("5m").sign(privateKey);
    const options = { issuer: "https://controlled.invalid", audience: "cybergents", algorithms: ["ES256"] };
    expect((await jwtVerify(token, resolve, options)).payload.sub).toBe("synthetic-agent");
    await expect(jwtVerify(token, resolve, { ...options, audience: "other-tenant" })).rejects.toThrow();
    await expect(jwtVerify(token, resolve, { ...options, issuer: "https://attacker.invalid" })).rejects.toThrow();
    await expect(jwtVerify(token, resolve, { ...options, algorithms: ["RS256"] })).rejects.toThrow();
    await expect(jwtVerify(token.slice(0, -8) + "AAAAAAAA", resolve, options)).rejects.toThrow();
    const expired = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: "rotation-1" }).setExpirationTime(Math.floor(Date.now() / 1000) - 1).sign(privateKey);
    await expect(jwtVerify(expired, resolve, { algorithms: ["ES256"] })).rejects.toThrow(/exp/);
  });

  it("binds DPoP to a public key, access token, method, URL and recent issuance", async () => {
    const { publicKey, privateKey } = await generateKeyPair("ES256"), jwk = await exportJWK(publicKey);
    const jkt = await calculateJwkThumbprint(jwk), token = "controlled-synthetic-access-token";
    const ath = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))).toString("base64url");
    const proof = await new SignJWT({ htm: "POST", htu: "https://cybergents.invalid/api/v1/handshake", ath }).setProtectedHeader({ alg: "ES256", typ: "dpop+jwt", jwk }).setIssuedAt().setJti("proof-1").sign(privateKey);
    const claims = { cnf: { jkt } };
    expect((await verifyProofOfPossession(proof, token, claims, "POST", "https://cybergents.invalid/api/v1/handshake")).jkt).toBe(jkt);
    await expect(verifyProofOfPossession(null, token, claims, "POST", "https://cybergents.invalid/api/v1/handshake")).rejects.toThrow();
    await expect(verifyProofOfPossession(proof, "different-token", claims, "POST", "https://cybergents.invalid/api/v1/handshake")).rejects.toThrow();
    await expect(verifyProofOfPossession(proof, token, { cnf: { jkt: "other-key" } }, "POST", "https://cybergents.invalid/api/v1/handshake")).rejects.toThrow();
    await expect(verifyProofOfPossession(proof, token, claims, "GET", "https://cybergents.invalid/api/v1/handshake")).rejects.toThrow();
    await expect(verifyProofOfPossession(proof, token, claims, "POST", "https://cybergents.invalid/other")).rejects.toThrow();
    const stale = await new SignJWT({ htm: "POST", htu: "https://cybergents.invalid/api/v1/handshake", ath }).setProtectedHeader({ alg: "ES256", typ: "dpop+jwt", jwk }).setIssuedAt(Math.floor(Date.now() / 1000) - 120).setJti("proof-stale").sign(privateKey);
    await expect(verifyProofOfPossession(stale, token, claims, "POST", "https://cybergents.invalid/api/v1/handshake")).rejects.toThrow();
  });
});
