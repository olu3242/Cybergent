import { canonical } from "@/lib/engine/binding";
import { CybergentsAdapter, type CybergentsProposal,type ExecutionAuthorization } from "./cybergents-adapter";

export type IWayLoadAssignment = {
  loadId: string;
  expectedVersion: number;
  driverId: string;
  vehicleId: string;
  reason: string;
  governance?: {assignmentId:string;assignmentRevision:number;assignmentRunId:string;deploymentId:string};
};

export type IWayCommandReceipt = {
  receipt_id: string;
  loadId: string;
  status: "assigned";
  version: number;
};

export type IWayCommandClient = (
  attemptId: string,
  validUntil: string,
  command: {
    action: "load:assign";
    resourceId: string;
    expectedVersion: number;
    payload: { driverId: string; vehicleId: string; reason: string };
  },
  authorization:ExecutionAuthorization,
) => Promise<IWayCommandReceipt | null>;

export function iwayLoadAssignmentProposal(
  connectionId: string,
  agentId: string,
  credentialFingerprint: string,
  assignment: IWayLoadAssignment,
): CybergentsProposal {
  return {
    agent: { id: agentId, label: "I-WAY load assignment agent" },
    credential: { fingerprint: credentialFingerprint },
    connectionId,
    action: "load.assign",
    resource: "loads",
    sensitivity: "protected",
    destination: "iway-dispatch",
    recordCount: 1,
    params: {
      loadId: assignment.loadId,
      expectedVersion: assignment.expectedVersion,
      driverId: assignment.driverId,
      vehicleId: assignment.vehicleId,
      reason: assignment.reason,
      ...(assignment.governance??{}),
    },
  };
}

export async function enforceIWayLoadAssignment(
  adapter: CybergentsAdapter,
  proposal: CybergentsProposal,
  idempotencyKey: string,
  assignment: IWayLoadAssignment,
  executeCommand: IWayCommandClient,
) {
  assignment=Object.freeze({...assignment,...(assignment.governance?{governance:Object.freeze({...assignment.governance})}:{})});
  const expected = iwayLoadAssignmentProposal(proposal.connectionId, proposal.agent.id ?? "", proposal.credential?.fingerprint ?? "", assignment);
  if (canonical(proposal) !== canonical(expected)) throw new Error("Assignment does not match the approved proposal");
  return adapter.enforce<IWayCommandReceipt>(
    proposal,
    idempotencyKey,
    async (attemptId, _proposal, validUntil,authorization) => {
      return executeCommand(attemptId, validUntil, {
        action: "load:assign",
        resourceId: assignment.loadId,
        expectedVersion: assignment.expectedVersion,
        payload: {
          driverId: assignment.driverId,
          vehicleId: assignment.vehicleId,
          reason: assignment.reason,
        },
      },authorization);
    },
  );
}
