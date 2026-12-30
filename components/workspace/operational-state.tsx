import type {OperationalState} from "@/lib/data/operational";

/** Independent labels: source silence never completes or cancels a business run. */
export function OperationalStatePanel({view}:{view:OperationalState|null}){
 if(!view)return null;
 return <section className="glass mt-8 p-6" aria-labelledby="observation-state"><h2 id="observation-state" className="text-base font-semibold">Business runs and observation freshness</h2>
  <p className="mt-2 text-sm text-ink-muted">Evaluated at {view.evaluated_at}. Business state, human approval, observation freshness, connector health and posture are independent. Fresh telemetry alone never authorizes execution.</p>
  {view.agents.length===0&&<p className="mt-4 text-sm">No observed agents.</p>}
  {view.agents.map(agent=><article key={agent.agent_id} className="mt-4 rounded border border-line p-4"><h3 className="break-words font-semibold">{agent.stable_id}</h3>
   <dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">
    <div><dt className="text-ink-muted">Observation freshness</dt><dd className="font-medium">{agent.observation.status==="stale"?"Stale reporting":agent.observation.status.replaceAll("_"," ")}</dd></div>
    <div><dt className="text-ink-muted">Last authenticated source observation (ISO 8601)</dt><dd className="break-words">{agent.observation.last_authenticated_at??"Never"}</dd></div>
    <div><dt className="text-ink-muted">Freshness deadline</dt><dd>{agent.observation.threshold_seconds} seconds · {agent.observation.mandatory?"Mandatory":"Not mandatory"}</dd></div>
    <div><dt className="text-ink-muted">Connector health</dt><dd>{agent.connector.status} · Discovery {agent.connector.can_discover?"available":"unavailable"} · Enforcement {agent.connector.can_enforce?"available":"unavailable"}</dd></div>
    <div><dt className="text-ink-muted">Security posture</dt><dd>{agent.posture.classification} · Assessment {agent.posture.assessment_current?"current":"requires reassessment"}</dd></div>
    <div><dt className="text-ink-muted">Protected execution</dt><dd>{agent.enforcement.freshness_allowed?"Freshness check passed; final admission and all other controls required":"Restricted: mandatory authenticated freshness unavailable"}</dd></div>
   </dl>
   {agent.business_runs.length===0?<p className="mt-3 text-sm text-ink-muted">No governed business runs.</p>:<ul className="mt-3 space-y-3">{agent.business_runs.map(run=><li key={run.run_id} className="break-words border-t border-line pt-3 text-sm">Business run: <strong>{run.status}</strong> · Human approval: {run.human_approval.status.replaceAll("_"," ")} · {run.human_approval.recorded_approvals}/{run.human_approval.required_approvals} approvals · {run.human_approval.waiting_requests} waiting requests<br/><span className="text-xs text-ink-muted">{run.run_id}</span></li>)}</ul>}
  </article>)}
 </section>;
}
