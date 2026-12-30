import {it,expect} from "vitest";
import {scrubAudit} from "@/lib/audit/package";
it("preserves independent authorization/posture judgments while removing credential material",()=>{
 expect(scrubAudit({identity_assurance:"verified",authorization_status:"delegated",posture:"high_risk",authorization:"Bearer private",access_token:"private",credential_fingerprint:"hash"})).toEqual({identity_assurance:"verified",authorization_status:"delegated",posture:"high_risk",authorization:"[redacted]",access_token:"[redacted]",credential_fingerprint:"[redacted]"});
});
