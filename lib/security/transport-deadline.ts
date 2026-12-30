/** Bound the whole exchange, including a transport or stream that ignores abort. */
export async function withTransportDeadline<T>(maximumMs: number, operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (!Number.isSafeInteger(maximumMs) || maximumMs < 1 || maximumMs > 60_000) throw new Error("Invalid transport deadline");
  const controller = new AbortController(), deadline = performance.now() + maximumMs;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const value = await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      new Promise<never>((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error("Transport deadline exceeded")); }, maximumMs); timer.unref?.(); }),
    ]);
    if (controller.signal.aborted || performance.now() > deadline) throw new Error("Transport deadline exceeded");
    return value;
  } catch (error) { controller.abort(); throw error; }
  finally { if (timer) clearTimeout(timer); }
}

export function discardResponseBody(response: Response) {
  try { void response.body?.cancel().catch(() => {}); } catch { /* Cleanup cannot hold a worker or change an outcome. */ }
}

export async function readTransportJson(response: Response, signal: AbortSignal, maxBytes: number, requireJson = true): Promise<unknown> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 1_048_576) throw new Error("Invalid transport byte limit");
  if (signal.aborted || !response.body || (requireJson && !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? ""))) {
    discardResponseBody(response); throw new Error("Invalid transport response");
  }
  const declared = response.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) { discardResponseBody(response); throw new Error("Transport response too large"); }
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let bytes = 0;
  const cancel = () => { try { void reader.cancel().catch(() => {}); } catch { /* Cancellation is best-effort. */ } };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    for (;;) {
      const part = await reader.read();
      if (signal.aborted) throw new Error("Transport deadline exceeded");
      if (part.done) break;
      bytes += part.value.length;
      if (bytes > maxBytes) throw new Error("Transport response too large");
      chunks.push(part.value);
    }
    const all = new Uint8Array(bytes); let offset = 0;
    for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(all));
  } finally {
    signal.removeEventListener("abort", cancel); cancel();
    try { reader.releaseLock(); } catch { /* An aborted pending read must not delay the caller. */ }
  }
}
