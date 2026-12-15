"use client";
import {useState} from "react";
type Observation={id:string;source_kind:string;summary:string;type:string;outcome:string|null;occurred_at:string;known_at:string|null};
type View={records:Observation[];legacyUnknownKnowledgeRecords:number;unknownKnowledgeExcluded:boolean;limitations:string[];
 coverage?:{earliestOccurredAt:string|null;latestOccurredAt:string|null;earliestKnownAt:string|null;latestKnownAt:string|null;emptyHistory:boolean;requestedBeforeObservedHistory:boolean}};
export function TemporalActivity({slug,sample}:{slug:string;sample:boolean}){
 const [occurred,setOccurred]=useState(""),[known,setKnown]=useState(""),[view,setView]=useState<View|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function load(){setBusy(true);setError("");try{
  const query=new URLSearchParams();if(occurred)query.set("occurredBefore",new Date(occurred).toISOString());if(known)query.set("knownBefore",new Date(known).toISOString());
  const response=await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/activity?${query}`,{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error??"Activity is unavailable");setView(data);
 }catch(e){setError(e instanceof Error?e.message:"Activity is unavailable");}finally{setBusy(false);}}
 return <section className="glass mt-8 p-6" aria-labelledby="historical-activity"><h2 id="historical-activity" className="text-base font-semibold">Activity as of a selected time</h2>
  <p className="mt-2 text-sm text-ink-muted">Occurrence time describes when the source says something happened. Knowledge time describes when Cybergents received it. Late observations do not change current authorization.</p>
  {sample?<p className="mt-3 text-sm text-ink-muted">Sample view. Historical queries require an authenticated workspace with actual source records.</p>:<>
   <div className="mt-4 grid gap-4 md:grid-cols-3"><label className="text-sm" htmlFor="occurred-cutoff">Occurred on or before<input id="occurred-cutoff" className="mt-2 block w-full rounded border border-line bg-void p-2" type="datetime-local" step="1" value={occurred} onChange={e=>setOccurred(e.target.value)}/></label>
    <label className="text-sm" htmlFor="known-cutoff">Known on or before<input id="known-cutoff" className="mt-2 block w-full rounded border border-line bg-void p-2" type="datetime-local" step="1" value={known} onChange={e=>setKnown(e.target.value)}/></label>
    <button type="button" className="mt-6 rounded border border-line p-2 text-sm disabled:opacity-50" disabled={busy} onClick={load}>{busy?"Loading history…":"Read historical observations"}</button></div>
   {error&&<p role="alert" className="mt-3 text-sm">{error}</p>}
   {view&&<div className="mt-4"><p role="status" className="text-sm text-ink-muted">{view.records.length} recorded observations. {view.legacyUnknownKnowledgeRecords} legacy records have unknown knowledge time{view.unknownKnowledgeExcluded?" and are excluded":""}.</p>
    {view.coverage&&<p className="mt-2 text-sm text-ink-muted">{view.coverage.emptyHistory?"No retained observations establish a coverage boundary.":`Retained occurrence coverage: ${view.coverage.earliestOccurredAt?new Date(view.coverage.earliestOccurredAt).toLocaleString():"Unknown"} to ${view.coverage.latestOccurredAt?new Date(view.coverage.latestOccurredAt).toLocaleString():"Unknown"}. Earliest known receipt: ${view.coverage.earliestKnownAt?new Date(view.coverage.earliestKnownAt).toLocaleString():"Unknown"}.`}{view.coverage.requestedBeforeObservedHistory?" The requested cutoff precedes recorded coverage; an empty result does not prove that no event occurred.":""} Coverage does not establish complete collection or a verified purge boundary.</p>}
    <ol className="mt-4 space-y-4">{view.records.map(row=><li key={row.id} className="border-t border-line pt-3"><p className="break-words text-sm font-medium">{row.summary}</p><p className="mt-1 break-words text-xs text-ink-muted">Occurred: {new Date(row.occurred_at).toLocaleString()} · Known: {row.known_at?new Date(row.known_at).toLocaleString():"Unknown (historical record)"} · {row.source_kind}{row.outcome?` · ${row.outcome}`:""}</p></li>)}</ol>
    <ul className="mt-4 space-y-1 text-xs text-ink-muted">{view.limitations.map(note=><li key={note}>{note}</li>)}</ul></div>}
  </>}
 </section>;
}
