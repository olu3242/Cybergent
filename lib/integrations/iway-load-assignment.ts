import { CybergentsAdapter, type CybergentsProposal } from "./cybergents-adapter";

export type IWayLoadAssignment = {
  loadId: string;
  expectedVersion: number;
  driverId: string;
  vehicleId: string;
  reason: string;
};

export type IWayCommandReceipt = {
  receiptId: string;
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
    params: {
      loadId: assignment.loadId,
      expectedVersion: assignment.expectedVersion,
      driverId: assignment.driverId,
      vehicleId: assignment.vehicleId,
      reason: assignment.reason,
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
  return adapter.enforce<IWayCommandReceipt>(
    proposal,
    idempotencyKey,
    async (attemptId) => {
      const validUntil = new Date(Date.now() + 30_000).toISOString();
      return executeCommand(attemptId, validUntil, {
        action: "load:assign",
        resourceId: assignment.loadId,
        expectedVersion: assignment.expectedVersion,
        payload: {
          driverId: assignment.driverId,
          vehicleId: assignment.vehicleId,
          reason: assignment.reason,
        },
      });
    },
  );
}
