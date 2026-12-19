import type {
  ActivityRow, AgentDetail, AutomationsView, AgentRow, ConnectionRow, EvidenceRow, IncidentView, KeyRow, MemberRow, NotificationRow,
  OverviewView, PolicyAdminView, PolicyView, RequestDetail, RequestRow, SetupItem, WorkspaceSummary,
} from "./types";
import type {OperationalState,TemporalView} from "./operational";

/** One read model per screen. Two implementations: sample (demo, no backend) and Supabase (live, RLS-scoped). */
export interface WorkspaceRepo {
  workspace: WorkspaceSummary;
  overview(): Promise<OverviewView>;
  setup(): Promise<SetupItem[]>;
  agents(): Promise<AgentRow[]>;
  agent(stableId: string): Promise<AgentDetail | null>;
  verification(): Promise<RequestDetail | null>;
  policy(): Promise<PolicyView | null>;
  requests(): Promise<RequestRow[]>;
  request(ref: string): Promise<RequestDetail | null>;
  activity(): Promise<ActivityRow[]>;
  temporalActivity(occurred?:string|null,known?:string|null): Promise<TemporalView|null>;
  operationalState(): Promise<OperationalState|null>;
  incidents(): Promise<IncidentView[]>;
  notifications(): Promise<NotificationRow[]>;
  evidence(): Promise<EvidenceRow[]>;
  connections(): Promise<ConnectionRow[]>;
  people(): Promise<MemberRow[]>;
  apiKeys(): Promise<KeyRow[]>;
  policyAdmin(): Promise<PolicyAdminView>;
  automations(): Promise<AutomationsView>;
}
