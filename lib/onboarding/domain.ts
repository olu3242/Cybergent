import { Resolver } from "node:dns/promises";
import { createHash } from "node:crypto";

export type TxtResolver = (name: string) => Promise<string[][]>;
export const resolveDomainTxt: TxtResolver = async (name) => {
  const resolver = new Resolver({ timeout: 2000, tries: 1 });
  const deadline = setTimeout(() => resolver.cancel(), 3000);
  try { return await resolver.resolveTxt(name); }
  finally { clearTimeout(deadline); }
};

/** Reads only the server-issued DNS name; arbitrary request URLs are not used. */
export async function matchingDomainProof(name: string, expectedHash: string, resolver: TxtResolver = resolveDomainTxt) {
  if (!/^_cybergents-challenge\.[a-z0-9.-]{3,253}$/.test(name) || !/^[a-f0-9]{64}$/.test(expectedHash)) throw new Error("Invalid domain verification context");
  const records = await resolver(name);
  if (!Array.isArray(records) || records.length > 100) throw new Error("Bounded DNS response required");
  for (const chunks of records) {
    if (!Array.isArray(chunks) || chunks.some((chunk) => typeof chunk !== "string") || chunks.join("").length > 2048) continue;
    const value = chunks.join("");
    if (!/^cg-domain-verification=[a-f0-9]{64}$/.test(value)) continue;
    const digest = createHash("sha256").update(value).digest("hex");
    if (digest === expectedHash) return digest;
  }
  return null;
}
