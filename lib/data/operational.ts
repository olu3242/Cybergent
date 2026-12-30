import type {SupabaseClient} from "@supabase/supabase-js";

export type OperationalState={evaluated_at:string;clock:string;agents:{agent_id:string;stable_id:string;connection_id:string|null;
 observation:{status:string;last_authenticated_at:string|null;received_at:string|null;source_event_id:string|null;threshold_seconds:number;mandatory:boolean};
 connector:{status:string;can_discover:boolean;can_enforce:boolean;last_seen_at:string|null};
 posture:{classification:string;confidence:string;valid_until:string|null;assessment_current:boolean};
 enforcement:{freshness_allowed:boolean;status:"requires_final_admission"|"blocked_observation";limitations:string[]};
 business_runs:{run_id:string;status:string;human_approval:{status:string;waiting_requests:number;required_approvals:number;recorded_approvals:number}}[];
}[]};
export type ExternalLifecycle={runs:{id:string;connectionId:string;externalRunId:string;agentId:string;state:string;terminal:boolean;eventCount:number;sourceReported:true;grantsExecutionAuthority:false}[];
 records:{id:string;runId:string;sourceEventId:string;externalRunId:string;eventType:string;terminalState:string|null;occurredAt:string|null;knownAt:string;clockStatus:string;projectionDisposition:string}[];
 unknownOccurrenceRecords:number;unknownOccurrenceExcluded:boolean;sourceReported:true;grantsExecutionAuthority:false};
export type TemporalView={records:{id:string;source_kind:string;summary:string;type:string;outcome:string|null;occurred_at:string;known_at:string|null}[];
 legacyUnknownKnowledgeRecords:number;unknownKnowledgeExcluded:boolean;limitations:string[];
 coverage?:{earliestOccurredAt:string|null;latestOccurredAt:string|null;earliestKnownAt:string|null;latestKnownAt:string|null;emptyHistory:boolean;requestedBeforeObservedHistory:boolean};
 externalLifecycle:ExternalLifecycle};
export async function readTemporalActivity(db:SupabaseClient,workspace:string,occurred:string|null=null,known:string|null=null):Promise<TemporalView>{
 const [activity,lifecycle]=await Promise.all([
  db.rpc("activity_as_of",{p_workspace:workspace,p_occurred_before:occurred,p_known_before:known,p_limit:100}),
  db.rpc("external_lifecycle_history",{p_workspace:workspace,p_occurred_before:occurred,p_known_before:known,p_limit:100}),
 ]);
 if(activity.error)throw activity.error;if(lifecycle.error)throw lifecycle.error;
 return {...activity.data,externalLifecycle:lifecycle.data} as TemporalView;
}
