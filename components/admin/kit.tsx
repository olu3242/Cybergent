"use client";
// Shared admin console primitives: one action hook with explicit error states, form fields, and a confirm dialog.
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export type AdminErrorKind = "unauthenticated" | "forbidden" | "notfound" | "conflict" | "validation" | "ratelimit" | "unavailable" | "failure" | "network";
export interface AdminError { kind: AdminErrorKind; message: string; issues?: { path: string; message: string }[] }

const KIND: Record<number, AdminErrorKind> = { 401: "unauthenticated", 403: "forbidden", 404: "notfound", 409: "conflict", 422: "validation", 429: "ratelimit", 503: "unavailable" };

export function useAdmin(slug: string) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<AdminError | null>(null);

  async function run<T = Record<string, unknown>>(op: string, body: unknown, opts: { refresh?: boolean } = {}): Promise<T | null> {
    setBusy(op); setError(null);
    try {
      const res = await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/admin/${op}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store",
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({ kind: KIND[res.status] ?? "failure", message: j.error ?? "The change was not saved.", issues: j.issues });
        return null;
      }
      if (opts.refresh !== false) router.refresh();
      return j as T;
    } catch {
      setError({ kind: "network", message: "Could not reach the server. The change may or may not have been saved; the page has been refreshed so you can check." });
      router.refresh();
      return null;
    } finally {
      setBusy(null);
    }
  }
  return { run, busy, error, setError, clear: () => setError(null) };
}

const HINT: Partial<Record<AdminErrorKind, string>> = {
  unauthenticated: "Your session ended. Sign in again, then retry.",
  forbidden: "Ask a workspace owner if you need this permission.",
  conflict: "Someone else changed this, or it is no longer in the state you saw. Reload and review before trying again.",
  ratelimit: "Wait a moment, then retry.",
  unavailable: "This deployment is missing server configuration for this action.",
};

export function ErrorNote({ error, onRetry }: { error: AdminError | null; onRetry?: () => void }) {
  const router = useRouter();
  if (!error) return null;
  return (
    <div role="alert" className="rounded-xl border border-bad/40 bg-bad/[0.07] px-4 py-3 text-sm">
      <p className="font-semibold text-bad">{error.message}</p>
      {HINT[error.kind] && <p className="mt-1 text-ink-muted">{HINT[error.kind]}</p>}
      {error.issues?.length ? <ul className="mt-2 list-disc pl-5 text-ink-muted">{error.issues.slice(0, 6).map((i) => <li key={i.path + i.message}><code className="font-mono text-xs">{i.path || "form"}</code> {i.message}</li>)}</ul> : null}
      <div className="mt-2 flex gap-2">
        {error.kind === "conflict" && <Button size="sm" onClick={() => router.refresh()}>Reload</Button>}
        {error.kind === "unauthenticated" && <a className="text-accent underline" href="/login">Sign in</a>}
        {onRetry && error.kind === "network" && <Button size="sm" onClick={onRetry}>Retry</Button>}
      </div>
    </div>
  );
}

export function SuccessNote({ children }: { children: ReactNode }) {
  return <p role="status" className="rounded-xl border-l-4 border-ok bg-ok/[0.06] px-4 py-3 text-sm text-ink-muted">{children}</p>;
}

export const inputCls = "min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none disabled:opacity-60";

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: (id: string, describedBy?: string) => ReactNode; className?: string }) {
  const id = useId(), hid = hint || error ? id + "-h" : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children(id, hid)}
      {(hint || error) && <small id={hid} className={cn("mt-1 block", error ? "text-bad" : "text-ink-faint")}>{error ?? hint}</small>}
    </div>
  );
}

export function Check({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line bg-white/[0.02] px-3.5 py-2.5 text-sm has-[:checked]:border-accent/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent">
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--accent)]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span><span className="font-semibold text-ink">{label}</span>{hint && <small className="block text-ink-faint">{hint}</small>}</span>
    </label>
  );
}

export function Section({ title, description, actions, children, id }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; id?: string }) {
  const hid = useId();
  return (
    <section id={id} aria-labelledby={hid} className="glass mt-6 p-5 md:p-6">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 id={hid} className="text-lg font-semibold">{title}</h2>{description && <p className="mt-1 max-w-3xl text-sm text-ink-muted">{description}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

/** Explains why controls are missing: sample workspace, or the signed-in role lacks this permission. */
export function ReadOnlyNote({ mode, allowed, what }: { mode: "sample" | "live"; allowed: string; what: string }) {
  return (
    <p className="mt-6 rounded-xl border border-dashed border-line px-4 py-3 text-sm text-ink-muted">
      {mode === "sample"
        ? <>The sample workspace is read-only. In a live workspace, {allowed} can {what}.</>
        : <>You can view this, but only {allowed} can {what}. Changes are refused by the server for other roles.</>}
    </p>
  );
}

/** Two-step confirmation for revocation, publication and other sensitive changes. Native dialog: focus trap + Escape. */
export function ConfirmButton({ label, title, body, confirmLabel, onConfirm, danger, disabled, size = "sm", variant }: {
  label: string; title: string; body: ReactNode; confirmLabel: string; onConfirm: () => void | Promise<unknown>; danger?: boolean; disabled?: boolean;
  size?: "sm" | "md"; variant?: "primary" | "secondary" | "ghost";
}) {
  const ref = useRef<HTMLDialogElement>(null), hid = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) ref.current?.showModal(); else ref.current?.close(); }, [open]);
  return (
    <>
      <Button type="button" size={size} variant={variant} disabled={disabled} onClick={() => setOpen(true)} className={danger && !variant ? "border-bad/40 text-bad hover:border-bad" : undefined}>{label}</Button>
      <dialog ref={ref} aria-labelledby={hid} onClose={() => setOpen(false)}
        className="glass-strong m-auto w-[min(92vw,30rem)] rounded-2xl p-6 text-ink backdrop:bg-black/70 backdrop:backdrop-blur-sm">
        <h2 id={hid} className="text-lg font-semibold">{title}</h2>
        <div className="mt-2 text-sm text-ink-muted">{body}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" size="sm" autoFocus onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="button" size="sm" variant="primary" className={danger ? "bg-bad text-[#1a0306]" : undefined}
            onClick={async () => { setOpen(false); await onConfirm(); }}>{confirmLabel}</Button>
        </div>
      </dialog>
    </>
  );
}

export const csv = (s: string) => s.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
/** Date input value (YYYY-MM-DD) → end of that day UTC, ISO. */
export const endOfDayUtc = (d: string) => new Date(d + "T23:59:59Z").toISOString();
export const dateInDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
