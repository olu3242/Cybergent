// Explicit synthetic fixtures use the same reviewed deployment/assignment/run RPCs as the console.
import {createDb} from "../scripts/db-harness.mjs";
export async function createGovernedFixture(h:Awaited<ReturnType<typeof createDb>>,workspace:string,owner:string,agent:string,scopeOverrides:Record<string,unknown>={}){
 const user=async(fn:string,args:unknown[])=>(await h.as(owner,()=>h.one(`select public.${fn}(${args.map((_,i)=>`$${i+1}`).join(",")}) r`,args),{aal2:true})).r;
 const a=await h.one("select origin,runtime_binding,external_identity_ref from public.agents where workspace_id=$1 and id=$2",[workspace,agent]);
 const deployment=await user("register_governed_deployment",[workspace,agent,"synthetic-fixture/v1","test",a.origin==='external'?a.external_identity_ref:a.runtime_binding]);
 const scope={objective:"Execute the explicitly scoped synthetic verification workflow",purpose:"Synthetic operational verification",accountable_owner:owner,actions:["load.assign"],resources:["loads"],destinations:[],allow_local:true,
  data_purposes:[],data_scope:[],data_subjects:[],required_actions:[],expires_at:new Date(Date.now()+86400000).toISOString(),parent_assignment_id:null,parent_revision:null,allow_delegation:false,max_depth:8,
  amount_limit:null,record_limit:null,action_limit:1000,...scopeOverrides};
 const assignment=await user("create_governance_assignment",[workspace,agent,deployment.id,JSON.stringify(scope)]);
 await user("authorize_governance_assignment",[workspace,assignment.id,assignment.revision]);
 const run=await user("start_assignment_run",[workspace,assignment.id,assignment.revision,`synthetic-run-${assignment.id}`]);
 return {deployment,assignment,run,scope,params:{assignmentId:assignment.id,assignmentRevision:assignment.revision,assignmentRunId:run.id,deploymentId:deployment.id}};
}
