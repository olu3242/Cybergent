import {z} from "zod";
import {authenticateGateway} from "@/lib/server/gateway";
import {fromPg,json,problem} from "@/lib/server/http";
import {protectRateLimit} from "@/lib/server/protected-rate-limit";
import {boundedJson,safeOperationalMetadata} from "@/lib/security/metadata";
const Body=z.object({verifierId:z.string().uuid(),requestId:z.string().uuid(),attemptId:z.string().uuid(),bindingHash:z.string().regex(/^[a-f0-9]{64}$/),providerOperationId:z.string().uuid(),
 terminalState:z.literal("terminal_no_effect"),durableReference:z.string().trim().min(8).max(500),observedAt:z.string().datetime({offset:true}),finalizedAt:z.string().datetime({offset:true})}).strict();
// The independently approved source authenticates with its dedicated, connection-bound outcomes key.
// Neither key identity nor tenant identity is accepted from caller JSON.
export async function POST(req:Request){const auth=await authenticateGateway(req,"outcomes:write");if(!auth.ok)return problem(auth.status,auth.error);
 const limited=await protectRateLimit("outcome",auth.keyId,auth.admin);if(limited)return limited;
 const event=req.headers.get("idempotency-key");if(!event||event.length<8||event.length>200)return problem(400,"Idempotency-Key header required");
 const input=await boundedJson(req);if(input!==null&&!safeOperationalMetadata(input))return problem(422,"Use opaque references; reusable credentials do not belong in finality metadata.");const parsed=Body.safeParse(input);if(!parsed.success)return problem(422,"A bound durable terminal no-effect assertion is required; absence is insufficient");const b=parsed.data;
 const {data,error}=await auth.admin.rpc("record_independent_no_effect",{p_workspace:auth.workspaceId,p_authenticated_key:auth.keyId,p_verifier:b.verifierId,p_request:b.requestId,p_attempt:b.attemptId,p_binding:b.bindingHash,
  p_provider_operation:b.providerOperationId,p_terminal_state:b.terminalState,p_durable_reference:b.durableReference,p_observed:b.observedAt,p_finalized:b.finalizedAt,p_event:event});
 return error?fromPg(error):json(data,data.replay?200:201);
}
