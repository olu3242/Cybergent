"use client";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { StatusChip } from "@/components/ui/status-chip";
import { Button } from "@/components/ui/button";
import type { Tone } from "@/lib/engine/types";

/** Serializable cell: plain text, a status chip, or a link. Keeps server → client props JSON-safe. */
export type Cell = string | { chip: string; tone?: Tone } | { text: string; href: string; sub?: string } | { text: string; sub: string } | { text: string; actionId: string; label: string; disabled: boolean };
const textOf = (c: Cell) => typeof c === "string" ? c : "chip" in c ? c.chip : c.text + ("sub" in c && c.sub ? " " + c.sub : "");

export function DataPanel({ title, cols, rows, empty = "No records yet.", onRowAction }: {
  title: string; cols: string[]; rows: Cell[][]; empty?: string; onRowAction?: (id: string) => void;
}) {
  const [q, setQ] = useState(""), id = useId();
  const shown = useMemo(() => rows.filter((r) => !q || r.some((c) => textOf(c).toLowerCase().includes(q.toLowerCase()))), [rows, q]);
  return (
    <section className="glass mt-6 overflow-hidden p-0" aria-labelledby={id + "h"}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id={id + "h"} className="text-base font-semibold">{title}</h2>
        <label className="relative flex items-center">
          <span className="sr-only">Filter records</span>
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-ink-faint" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter records" autoComplete="off"
            className="min-h-9 w-56 rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none" />
          <span className="ml-3 font-mono text-xs text-ink-faint" aria-live="polite">{q ? `${shown.length} of ${rows.length}` : ""}</span>
        </label>
      </header>
      {rows.length === 0 ? <p className="px-5 py-10 text-center text-ink-muted">{empty}</p> : (
        <table className="cg-table block w-full text-left text-[0.94rem] md:table">
          <thead className="hidden md:table-header-group"><tr>{cols.map((c) => <th key={c} scope="col" className="px-5 py-3 font-mono text-[0.7rem] font-semibold uppercase tracking-wider text-ink-faint">{c}</th>)}</tr></thead>
          <tbody className="block divide-y divide-line md:table-row-group">
            {shown.map((r, i) => (
              <tr key={i} className="block px-5 py-3 transition hover:bg-ink/[0.02] md:table-row md:p-0">
                {r.map((c, j) => (
                  <td key={j} className="flex items-start justify-between gap-4 py-1 md:table-cell md:px-5 md:py-3.5">
                    <span className="font-mono text-[0.7rem] uppercase text-ink-faint md:hidden">{cols[j]}</span>
                    <CellView c={c} onRowAction={onRowAction} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function CellView({ c, onRowAction }: { c: Cell; onRowAction?: (id: string) => void }) {
  if (typeof c === "string") return <span className={`min-w-0 break-words${c.length < 22 ? " md:whitespace-nowrap" : ""}`}>{c}</span>;
  if ("chip" in c) return <StatusChip label={c.chip} tone={c.tone} />;
  if ("actionId" in c) return <Button type="button" size="sm" aria-label={c.label} disabled={c.disabled || !onRowAction} onClick={() => onRowAction?.(c.actionId)}>{c.text}</Button>;
  const body = <><span className="font-medium">{c.text}</span>{"sub" in c && c.sub && <small className="block text-sm text-ink-faint">{c.sub}</small>}</>;
  return "href" in c ? <Link href={c.href} className="min-w-0 break-words text-ink hover:text-accent">{body}</Link> : <span className="min-w-0 break-words">{body}</span>;
}
