import { lookup } from "node:dns/promises";

export function isPrivateAddress(address: string) {
  if (/^(?:127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(address)) return true;
  if (/^172\.(?:1[6-9]|2\d|3[01])\./.test(address)) return true;
  if (address === "::1" || address.startsWith("fc") || address.startsWith("fd") || address.startsWith("fe80:")) return true;
  return false;
}

export async function validateTrustedKeyUrl(rawUrl: string) {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false as const, error: "Invalid JWKS URL" };
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    return { ok: false as const, error: "JWKS URL must be HTTPS without credentials or fragments" };
  }
  try {
    const addresses = await lookup(url.hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) {
      return { ok: false as const, error: "JWKS host resolves to a prohibited address" };
    }
  } catch {
    return { ok: false as const, error: "JWKS host could not be resolved" };
  }
  return { ok: true as const, url };
}

export async function tokenFingerprint(jwt: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jwt));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
