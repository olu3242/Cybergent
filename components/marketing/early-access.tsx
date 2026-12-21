"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const field = "min-h-11 w-full rounded-xl border border-line bg-surface/80 px-3.5 py-2.5 text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none";

export function EarlyAccessForm({ contactEmail, previewRestricted = false }: { contactEmail: string; previewRestricted?: boolean }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  if (previewRestricted) return <div className="glass-strong p-6 md:p-8"><p className="text-ink-muted">Early access requests are disabled on this protected preview. Explore the sample workspace to review the experience.</p></div>;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setState("sending");
    try {
      const res = await fetch("/api/early-access", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
      if (res.ok) { setState("done"); setMsg("Thank you. We will be in touch about early access."); form.reset(); return; }
      if (res.status === 503) {
        // No backend configured: fall back to the visitor's own mail app. Nothing is stored.
        const body = `Name: ${data.name}\nWork email: ${data.email}\nBusiness: ${data.biz}\nStarting use case: ${data.use}\nNotes: ${data.notes ?? ""}`;
        location.href = `mailto:${contactEmail}?subject=${encodeURIComponent("Cybergents early access")}&body=${encodeURIComponent(body)}`;
        setState("idle"); return;
      }
      const j = await res.json().catch(() => ({}));
      setState("error"); setMsg(j.error ?? "Something went wrong. Please try again.");
    } catch { setState("error"); setMsg("Network error. Please try again."); }
  }

  return (
    <form onSubmit={submit} className="glass-strong grid gap-4 p-6 md:grid-cols-2 md:p-8" noValidate={false}>
      <div><label htmlFor="name" className="mb-1.5 block text-sm font-semibold">Name</label><input id="name" name="name" autoComplete="name" required maxLength={200} className={field} /></div>
      <div><label htmlFor="email" className="mb-1.5 block text-sm font-semibold">Work email</label><input id="email" name="email" type="email" autoComplete="email" required maxLength={320} className={field} /></div>
      <div><label htmlFor="biz" className="mb-1.5 block text-sm font-semibold">Business and industry</label><input id="biz" name="biz" autoComplete="organization" required maxLength={300} className={field} /></div>
      <div><label htmlFor="use" className="mb-1.5 block text-sm font-semibold">Where would you start?</label>
        <select id="use" name="use" className={field}><option>Internal agent defense</option><option>External agent handshake</option><option>Audit package</option><option>Not sure yet</option></select></div>
      <div className="md:col-span-2"><label htmlFor="notes" className="mb-1.5 block text-sm font-semibold">Anything else (optional)</label><textarea id="notes" name="notes" rows={3} maxLength={4000} className={field} /></div>
      {/* honeypot: hidden from people, tempting to bots */}
      <div aria-hidden="true" className="hidden"><label htmlFor="website">Website</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      <div className="flex flex-wrap items-center gap-4 md:col-span-2">
        <Button variant="primary" size="lg" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Request early access"}</Button>
        <p role="status" aria-live="polite" className={state === "error" ? "text-bad" : "text-ok"}>{msg}</p>
      </div>
    </form>
  );
}
