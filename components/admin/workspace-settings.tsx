"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmButton, ErrorNote, Field, inputCls, Section, SuccessNote, useAdmin } from "@/components/admin/kit";
import type { WorkspaceSettings } from "@/lib/admin/schemas";

export function WorkspaceSettingsPanel({ slug, settings, canEdit, browsingHistory }: {
  slug: string;
  settings: WorkspaceSettings;
  canEdit: boolean;
  browsingHistory: boolean;
}) {
  const admin = useAdmin(slug);
  const [notice, setNotice] = useState("");
  const pathname = `/w/${encodeURIComponent(slug)}/settings`;
  const oldest = settings.history.at(-1)?.revision;
  const busy = admin.busy !== null;

  async function change(operation: "save" | "restore", values: { displayName: string } | { restoreRevision: number }) {
    setNotice("");
    const result = await admin.run<{ revision: number; changed: boolean }>(`workspace.settings.${operation}`, {
      expectedRevision: settings.revision, ...values,
    });
    if (result) setNotice(result.changed ? `Saved revision ${result.revision}.` : "The current revision already contains that display name.");
  }

  return <Section title="Workspace display name" description={`Current revision ${settings.revision}`}>
    {canEdit ? <form className="max-w-lg space-y-3" onSubmit={event => {
      event.preventDefault();
      const displayName = new FormData(event.currentTarget).get("displayName");
      if (typeof displayName === "string") void change("save", { displayName });
    }}>
      <Field label="Display name" hint="Saving or restoring a name requires multifactor verification within the last 10 minutes.">
        {(id, hint) => <input key={settings.revision} id={id} aria-describedby={hint} className={inputCls}
          name="displayName" defaultValue={settings.display_name ?? ""} required maxLength={120} disabled={busy} />}
      </Field>
      <Button type="submit" size="sm" disabled={busy}>Save display name</Button>
    </form> : <p>{settings.display_name ?? "Current display name unavailable in revision history"}</p>}
    <div className="mt-3 space-y-2">
      <ErrorNote error={admin.error} />
      {notice && <SuccessNote>{notice}</SuccessNote>}
    </div>
    <h3 className="mt-6 font-semibold">Revision history</h3>
    <ol className="mt-2 divide-y divide-line">
      {settings.history.map(entry => <li key={entry.revision} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div>
          <p className="text-sm font-semibold">{entry.display_name ?? "Legacy name withheld"} · Revision {entry.revision}{entry.revision === settings.revision ? " (current)" : ""}</p>
          <p className="break-all text-xs text-ink-muted">
            <time dateTime={entry.recorded_at}>{new Date(entry.recorded_at).toISOString().replace("T", " ").slice(0, 19)} UTC</time>
            {entry.recorded_by ? ` · User ${entry.recorded_by}` : " · System"}
          </p>
        </div>
        {canEdit && entry.revision < settings.revision && entry.display_name !== null && entry.display_name !== settings.display_name &&
          <ConfirmButton label={`Restore revision ${entry.revision}`} title={`Restore revision ${entry.revision}?`}
            body={<>The workspace will use the display name <strong>{entry.display_name}</strong>. This creates a new revision.</>}
            confirmLabel="Restore display name" disabled={busy} onConfirm={() => change("restore", { restoreRevision: entry.revision })} />}
      </li>)}
    </ol>
    {settings.history.length === 0 && <p className="text-sm text-ink-muted">No earlier revisions.</p>}
    <nav className="mt-3 flex gap-4 text-sm text-accent" aria-label="Revision history pages">
      {browsingHistory && <Link href={pathname}>Latest revisions</Link>}
      {oldest !== undefined && oldest > 1 && <Link href={`${pathname}?before=${oldest}`}>Older revisions</Link>}
    </nav>
  </Section>;
}
