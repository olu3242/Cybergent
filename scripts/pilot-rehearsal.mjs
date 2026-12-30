// B73. Offline rehearsal of the RC09 monitor-only worksheet. No authority or external effects.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";

const reference = z.string().regex(/^sim:[a-z0-9-]{1,48}$/);
const revision = z.string().regex(/^[a-f0-9]{40}$/);
const time = z.iso.datetime({ precision: 0 });
const count = z.int().min(0).max(1_000_000_000);
const micros = z.int().nonnegative();
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const terms = ["scopeAndPrice", "usageLimits", "protectionExclusions", "support",
  "dataAndRetention", "incidentResponse", "cancellationAndExit"];

const charter = z.strictObject({
  pilot: reference, workspace: reference, source: reference, recipient: reference,
  cybergents: revision, iway: revision, termsRevision: reference,
  mode: z.literal("monitor_only"), data: z.literal("synthetic_inventory"),
  scope: z.literal("discovery:write"), startsAt: time, endsAt: time, retentionDays: count.positive(),
  targets: z.strictObject({
    maxCustomerMinutes: count, maxSupportMinutes: count, maxServiceCostMicros: micros,
    minCoverageBps: count.min(1).max(10_000), manualAuditMinutes: count.positive(),
    minAuditMinutesSaved: count.positive()
  }),
  offer: z.strictObject({
    revision: reference, currency: z.literal("USD"), unit: z.literal("workspace_month"),
    minimumMicros: micros.positive(), minimumSignal: z.enum(["stated_amount", "priced_commitment"])
  })
}).refine(c => c.startsAt < c.endsAt && c.targets.minAuditMinutesSaved <= c.targets.manualAuditMinutes);

const review = z.strictObject({ charterSha256: digest, recordedAt: time, expiresAt: time });
const consent = review.extend({ state: z.enum(["granted", "declined", "withdrawn"]) }).nullable();
const decision = review.extend({ state: z.enum(["approved", "rejected", "superseded"]) }).nullable();
const observations = z.strictObject({
  charterSha256: digest,
  businessWrites: count.nullable(), disclosures: count.nullable(), unresolvedEffects: count.nullable(),
  installed: z.boolean().nullable(), auditChecked: z.boolean().nullable(),
  observerRevoked: z.boolean().nullable(), exitReviewed: z.boolean().nullable(),
  customerMinutes: count.nullable(), supportMinutes: count.nullable(), serviceCostMicros: micros.nullable(),
  inventoryAgents: count.nullable(), matchedAgents: count.nullable(),
  labeledCases: count.nullable(), adjudicatedCases: count.nullable(), auditMinutes: count.nullable()
});
const response = z.discriminatedUnion("signal", [
  z.strictObject({ charterSha256: digest, signal: z.enum(["declined", "undecided", "interest"]) }),
  z.strictObject({ charterSha256: digest, signal: z.enum(["stated_amount", "priced_commitment"]),
    amountMicros: micros })
]);
const worksheet = z.strictObject({
  version: z.literal(1), classification: z.literal("synthetic"), charter,
  observationConsent: consent, ownerReview: decision,
  serviceTerms: review.extend({ accepted: z.array(z.enum(terms)).max(terms.length) }).nullable(),
  observations: observations.nullable(), researchConsent: consent, buyerResponse: response.nullable()
});

function assessService(row, targets) {
  const failed = [], missing = [];
  for (const key of ["installed", "auditChecked", "observerRevoked", "exitReviewed"]) {
    if (row[key] === null) missing.push(key);
    else if (!row[key]) failed.push(key);
  }
  const compare = (key, value, maximum) => {
    if (value === null) missing.push(key);
    else if (value > maximum) failed.push(key);
  };
  compare("customerMinutes", row.customerMinutes, targets.maxCustomerMinutes);
  compare("supportMinutes", row.supportMinutes, targets.maxSupportMinutes);
  compare("serviceCostMicros", row.serviceCostMicros, targets.maxServiceCostMicros);
  compare("auditMinutes", row.auditMinutes, targets.manualAuditMinutes - targets.minAuditMinutesSaved);
  const ratio = (key, numerator, denominator, threshold) => {
    if (numerator !== null && denominator !== null && numerator > denominator) throw new Error("Invalid counts");
    if (numerator === null || !denominator) {
      missing.push(key);
      return { numerator, denominator, basisPoints: null };
    }
    // Compare exact integer products before truncating the displayed ratio.
    if (numerator * 10_000 < threshold * denominator) failed.push(key);
    return { numerator, denominator, basisPoints: Math.floor(numerator * 10_000 / denominator) };
  };
  const coverage = ratio("coverage", row.matchedAgents, row.inventoryAgents, targets.minCoverageBps);
  const adjudication = ratio("adjudication", row.adjudicatedCases, row.labeledCases, 10_000);
  return {
    state: missing.length ? "INCOMPLETE" : failed.length ? "MISSED" : "MET", failed, missing,
    coverage, adjudication, customerMinutes: row.customerMinutes, supportMinutes: row.supportMinutes,
    serviceCostMicros: row.serviceCostMicros,
    auditMinutesSaved: row.auditMinutes === null ? null : targets.manualAuditMinutes - row.auditMinutes
  };
}

function assessSignal(signal, offer) {
  if (!signal) return { state: "NO_RESPONSE" };
  if (!("amountMicros" in signal)) return { state: "BELOW_CRITERION", signal: signal.signal };
  const strongEnough = signal.signal === "priced_commitment" || offer.minimumSignal === "stated_amount";
  return {
    state: strongEnough && signal.amountMicros >= offer.minimumMicros ? "MEETS_FIXTURE_CRITERION" : "BELOW_CRITERION",
    signal: signal.signal, amountMicros: signal.amountMicros, currency: offer.currency, unit: offer.unit
  };
}

function rehearse(input) {
  const form = worksheet.parse(input);
  const { charter: plan, serviceTerms, observationConsent, ownerReview, observations: row,
    researchConsent, buyerResponse } = form;
  // The strict schema fixes field order. Bind each rehearsal record to the same scope and frozen criteria.
  const charterSha256 = createHash("sha256").update(JSON.stringify(plan)).digest("hex");
  const coversWindow = record => record?.charterSha256 === charterSha256 &&
    record.recordedAt <= plan.startsAt && record.expiresAt >= plan.endsAt;
  const holds = [];
  if (!coversWindow(observationConsent) || observationConsent.state !== "granted") holds.push("observationConsent");
  if (!coversWindow(ownerReview) || ownerReview.state !== "approved") holds.push("ownerReview");
  if (!coversWindow(serviceTerms)) holds.push("serviceTerms");
  else for (const term of terms) if (!serviceTerms.accepted.includes(term)) holds.push("serviceTerms." + term);
  // A stop condition must stay visible even if consent was withdrawn later.
  const safety = ["businessWrites", "disclosures", "unresolvedEffects"];
  const failed = safety.filter(key => row?.[key] > 0);
  const missing = safety.filter(key => row?.[key] === null);
  const service = failed.length ? { state: "STOP", failed, missing }
    : holds.length ? { state: "WITHHELD" }
    : !row ? { state: "UNMEASURED" }
    : row.charterSha256 !== charterSha256 ? { state: "SCOPE_MISMATCH" }
    : missing.length ? { state: "INCOMPLETE", missing }
    : assessService(row, plan.targets);
  const research = !coversWindow(researchConsent) || researchConsent.state !== "granted"
    ? { state: "WITHHELD", reason: "researchConsent" }
    : !["MET", "MISSED"].includes(service.state) ? { state: "WITHHELD", reason: "service" }
    : buyerResponse && buyerResponse.charterSha256 !== charterSha256 ? { state: "SCOPE_MISMATCH" }
    : assessSignal(buyerResponse, plan.offer);
  return {
    version: 1, classification: "synthetic rehearsal only", charterSha256, holds, service, research,
    externalEvidenceRequired: ["hosted qualification", "T28 human acceptance", "T32 independent acceptance",
      "independent security review", "authorized outreach and pilot", "customer consent and agreed terms",
      "customer effort acceptance", "attributable buyer evidence and owner review"],
    acceptance: { "BV-11": "NOT RUN", "BV-12": "NOT SATISFIED", externalPilot: "NO-GO", liveEnforcement: "NO-GO" }
  };
}

async function readWorksheet() {
  if (process.argv.length === 2) {
    return readFile(new URL("../docs/rc1/b51-b75/PILOT_REHEARSAL.example.json", import.meta.url), "utf8");
  }
  if (process.argv.length !== 3 || process.argv[2] !== "--stdin") throw new Error("Invalid arguments");
  const parts = [];
  let size = 0;
  for await (const part of process.stdin) {
    size += part.length;
    if (size > 32_768) throw new Error("Worksheet too large");
    parts.push(part);
  }
  return Buffer.concat(parts).toString("utf8");
}

try {
  console.log(JSON.stringify(rehearse(JSON.parse(await readWorksheet())), null, 2));
} catch {
  // Input may contain sensitive material. Do not echo rejected values or JSON snippets.
  console.error("Invalid synthetic worksheet. Use the bundled example or --stdin with a JSON document up to 32 KiB.");
  process.exitCode = 1;
}
