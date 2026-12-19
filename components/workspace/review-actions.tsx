"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApprovalMfa } from "@/components/workspace/approval-mfa";
import { Button } from "@/components/ui/button";
import { ROLE_LABEL } from "@/lib/format";
import type { DataMode } from "@/lib/data/types";
import type { WorkspaceRole } from "@/lib/engine/types";

export function ReviewActions({ mode, slug, refId, bindingHash, approverRoles, required, approvals, open }: {
  mode: DataMode; slug: string; refId: string; bindingHash: string; approverRoles: WorkspaceRole[]; required: number; approvals: number; open: boolean;
}) {
  const router = useRouter();
  const [sim, setSim] = useState(approvals), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const [needsMfa, setNeedsMfa] = useState(false);
  const [comment,setComment]=useState("");
  const [slot, setSlot] = useState<WorkspaceRole>(approverRoles[0] ?? "approver");

  if (mode === "sample") {
    const step = () => {
      const n = (sim + 1) % (required + 1);
      setSim(n);
      setMsg(n === 0 ? "Simulation reset. Nothing was executed."
        : n < required ? `Simulated: ${ROLE_LABEL[approverRoles[n - 1]!] ?? "a reviewer"} approved this exact request. ${required - n} independent review(s) still required, so it stays on hold.`
        : "Simulated: all independent reviews are in. In the product the action runs once at the enforcement point, and the outcome is recorded only after the downstream system confirms it. Changing the request would void every approval.");
    };
    return (
      <div className="mt-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={step} disabled={!open}>Simulate review</Button>
          <span className="font-mono text-sm text-ink-muted" data-testid="review-count">{sim} of {required} approvals</span>
        </div>
        {msg && <p role="status" className="mt-4 rounded-xl border-l-4 border-accent bg-accent/5 px-4 py-3 text-ink-muted">{msg}</p>}
      </div>
    );
  }

  async function vote(decision: "approve" | "reject") {
    setBusy(true); setMsg("");
    try {
      const res = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/requests/${encodeURIComponent(refId)}/votes`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision, bindingHash, slotRole: slot,comment:comment||undefined }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.status === 403 && j.code === "MFA_REQUIRED") {
        setNeedsMfa(true);
        setMsg("Verify your identity before voting.");
        return;
      }
      if (res.status === 409 && j.code === "EXPIRED") {
        setMsg("This request expired. No vote was recorded.");
        router.refresh();
        return;
      }
      if (!res.ok) { setMsg(j.error ?? "Your vote was not recorded."); return; }
      setMsg(`Recorded. Request is now ${String(j.status).replace("_", " ")} (${j.approvals} of ${j.required}).`);
      router.refresh();
    } catch {
      setMsg("Could not confirm whether your vote was recorded. The request will refresh.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <label className="block text-sm text-ink-muted">Decision rationale (required to independently attest emergency necessity and exhausted normal procedures)<textarea className="mt-2 w-full rounded-lg border border-line bg-surface p-3 text-ink" maxLength={1000} value={comment} onChange={event=>setComment(event.target.value)}/></label>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-ink-muted">Deciding as
          <select value={slot} onChange={(e) => setSlot(e.target.value as WorkspaceRole)} className="ml-2 min-h-9 rounded-lg border border-line bg-surface px-2 text-ink">
            {Array.from(new Set(approverRoles)).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </label>
        <Button variant="primary" onClick={() => vote("approve")} disabled={!open || busy || needsMfa}>Approve this exact request</Button>
        <Button onClick={() => vote("reject")} disabled={!open || busy || needsMfa}>Reject</Button>
      </div>
      {open && needsMfa && <ApprovalMfa onVerified={() => {
        setNeedsMfa(false);
        setMsg("Identity verified. Review the request and submit your decision.");
        router.refresh();
      }} />}
      <p className="text-sm text-ink-faint">Requires a multifactor check from the last 10 minutes. Your vote is bound to request hash <code className="font-mono">{bindingHash.slice(0, 12)}…</code></p>
      {msg && <p role="status" className="rounded-xl border-l-4 border-accent bg-accent/5 px-4 py-3 text-ink-muted">{msg}</p>}
    </div>
  );
}
