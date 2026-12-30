import type {TemporalView} from "@/lib/data/operational";
const stamp=(value:string|null)=>value??"Unknown";

/** GET forms keep both clocks reviewable in the URL and work without client hydration. */
export function TemporalActivity({slug,sample,view,occurred="",known="",error=""}:{slug:string;sample:boolean;view?:TemporalView|null;occurred?:string;known?:string;error?:string}){
 return <section className="glass mt-8 p-6" aria-labelledby="historical-activity"><h2 id="historical-activity" className="text-base font-semibold">Activity as of a selected time</h2>
  <p className="mt-2 text-sm text-ink-muted">Occurrence time describes when the source says something happened. Knowledge time describes when Cybergents received it. Late observations do not change current authorization.</p>
  {sample?<p className="mt-3 text-sm text-ink-muted">Sample view. Historical queries require an authenticated workspace with actual source records.</p>:<>
   <form method="get" action={`/w/${encodeURIComponent(slug)}/activity`} className="mt-4 grid gap-4 md:grid-cols-3">
    <label className="text-sm" htmlFor="occurred-cutoff">Occurred on or before (UTC)<input id="occurred-cutoff" name="occurredBefore" className="mt-2 block w-full rounded border border-line bg-void p-2" type="text" placeholder="ISO 8601 timestamp" defaultValue={occurred}/></label>
    <label className="text-sm" htmlFor="known-cutoff">Known on or before (UTC)<input id="known-cutoff" name="knownBefore" className="mt-2 block w-full rounded border border-line bg-void p-2" type="text" placeholder="ISO 8601 timestamp" defaultValue={known}/></label>
    <button type="submit" className="mt-6 rounded border border-line p-2 text-sm">Read historical observations</button>
   </form>
   {error&&<p role="alert" className="mt-3 text-sm">{error}</p>}
   {view&&<div className="mt-4"><p role="status" className="text-sm text-ink-muted">{view.records.length} operational and discovery observations. {view.legacyUnknownKnowledgeRecords} legacy records have unknown knowledge time{view.unknownKnowledgeExcluded?" and are excluded":""}.</p>
    {view.coverage&&<p className="mt-2 text-sm text-ink-muted">{view.coverage.emptyHistory?"No retained operational or discovery observations establish a coverage boundary.":`Retained operational and discovery occurrence coverage: ${stamp(view.coverage.earliestOccurredAt)} to ${stamp(view.coverage.latestOccurredAt)}. Earliest known receipt: ${stamp(view.coverage.earliestKnownAt)}.`}{view.coverage.requestedBeforeObservedHistory?" The requested cutoff precedes recorded coverage; an empty result does not prove that no event occurred.":""} Coverage does not establish complete collection or a verified purge boundary.</p>}
    <ol className="mt-4 space-y-4">{view.records.map(row=><li key={row.id} className="border-t border-line pt-3"><p className="break-words text-sm font-medium">{row.summary}</p><p className="mt-1 break-words text-xs text-ink-muted">Occurred: {stamp(row.occurred_at)} · Known: {stamp(row.known_at)} · {row.source_kind}{row.outcome?` · ${row.outcome}`:""}</p></li>)}</ol>
    <h3 className="mt-6 font-semibold">Source-reported external run history</h3><p className="mt-2 text-sm text-ink-muted">Reported lifecycle is observational. It never grants execution authority or changes a governed business run. Current terminal state remains latched; historical cutoffs reconstruct only observations available in that view.</p>
    {view.externalLifecycle.runs.length===0&&<p className="mt-3 text-sm">No external runs in this view.</p>}
    {view.externalLifecycle.runs.map(run=><div key={run.id} className="mt-4 rounded border border-line p-4"><p className="break-words font-medium">{run.externalRunId}: {run.state}{run.terminal?" · Terminal":""}</p><p className="mt-1 break-words text-xs text-ink-muted">Source agent: {run.agentId} · Connection: {run.connectionId} · {run.eventCount} distinct source events · Source reported</p></div>)}
    <ol className="mt-4 space-y-4">{view.externalLifecycle.records.map(row=><li key={row.id} className="border-t border-line pt-3"><p className="break-words text-sm font-medium">{row.eventType} · {row.sourceEventId}</p><p className="mt-1 break-words text-xs text-ink-muted">Run: {row.externalRunId} · Occurred: {stamp(row.occurredAt)} · Known: {stamp(row.knownAt)} · {row.clockStatus} · {row.projectionDisposition}</p></li>)}</ol>
    <p className="mt-3 text-xs text-ink-muted">{view.externalLifecycle.unknownOccurrenceRecords} external lifecycle records have unknown occurrence time{view.externalLifecycle.unknownOccurrenceExcluded?" and are excluded by the occurrence cutoff":""}. Knowledge time is the durable platform receipt time.</p>
    <ul className="mt-4 space-y-1 text-xs text-ink-muted">{view.limitations.map(note=><li key={note}>{note}</li>)}</ul></div>}
  </>}
 </section>;
}
