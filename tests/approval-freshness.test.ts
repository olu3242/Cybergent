import {describe,it,expect} from "vitest";
import {evaluateApprovals,refuseVote,bindingHash,type ApprovalVote} from "@/lib/engine";
const now=new Date("2026-12-14T12:00:00Z");
const req={agentId:"agent",bindingHash:"hash",requiredApprovals:1,approverRoles:["approver" as const],expiresAt:"2026-12-14T12:01:00Z"};
const vote:ApprovalVote={approverId:"human",slotRole:"approver",approverRoles:["approver"],decision:"approve",bindingHash:"hash",mfaVerifiedAt:"2026-12-14T11:59:00Z",decidedAt:now.toISOString()};
describe("execution-time approval freshness",()=>{
 it("expires an already approved request",()=>expect(evaluateApprovals(req,[vote],new Date("2026-12-14T12:02:00Z")).state).toBe("expired"));
 it.each(["not-a-date","2026-12-14T12:00:01Z"])("rejects invalid or future MFA: %s",timestamp=>expect(refuseVote(req,{...vote,mfaVerifiedAt:timestamp},[],now)).toMatch(/multifactor/));
 it("binds sensitivity as part of the material transaction",async()=>{
  const p={action:"load.assign",resource:"loads",sensitivity:"internal" as const};
  expect(await bindingHash("agent",p)).not.toBe(await bindingHash("agent",{...p,sensitivity:"protected"}));
 });
 it("does not count an approval dated in the future",()=>{
  const result=evaluateApprovals(req,[{...vote,decidedAt:"2026-12-14T12:00:01Z"}],now);
  expect(result.state).toBe("pending");expect(result.filled).toBe(0);expect(result.ignored[0]?.reason).toMatch(/future/);
 });
});
