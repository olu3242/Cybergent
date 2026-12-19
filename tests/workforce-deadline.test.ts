import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeEvidence } from "@/lib/workforce/governance";
const evidence = [{ id: 1, subject: "Synthetic observation", source: "Controlled source", assurance: "reported", payload: {} }];
afterEach(() => vi.useRealTimers());
describe("B54 advisory resource cleanup and failure fallback", () => {
  it("releases the analysis deadline after a completed valid result", async () => {
    vi.useFakeTimers();
    const result = await analyzeEvidence("ORACLE", evidence, async () => ({ summary: "Review the source.", findings: [{ observation: "The source is reported.", evidenceIds: [1] }], recommendations: [] }));
    expect(result.mode).toBe("ai_analysis");expect(vi.getTimerCount()).toBe(0);
  });
  it("aborts an unresponsive analyzer and falls back without security authority", async () => {
    vi.useFakeTimers();let signal: AbortSignal | undefined;
    const pending = analyzeEvidence("ORACLE", evidence, input => { signal = input.signal; return new Promise(() => {}); });
    await vi.advanceTimersByTimeAsync(10_001);
    expect(await pending).toMatchObject({ mode: "deterministic_fallback", fallbackReason: "provider_failed" });
    expect(signal?.aborted).toBe(true);expect(vi.getTimerCount()).toBe(0);
  });
});
