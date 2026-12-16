"use client";
import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";
import {ConfirmButton,Field,inputCls,Section} from "@/components/admin/kit";
import type {AgentRow} from "@/lib/data/types";
type Proposal={id:string;agent_id:string;scope_hash:string;scope:Record<string,unknown>;state:string;expires_at:string};
type Vote={proposal_id:string;slot:string;user_id:string};
export function ReviewedRecovery({slug,agents,roles,sample}:{slug:string;agents:AgentRow[];roles:string[];sample:boolean}){
 const [proposals,setProposals]=useState<Proposal[]>([]),[votes,setVotes]=useState<Vote[]>([]),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [agent,setAgent]=useState(""),[prior,setPrior]=useState(""),[identity,setIdentity]=useState(""),[credential,setCredential]=useState(""),[evidence,setEvidence]=useState("");
 const manageable=roles.some(role=>["owner","security_admin"].includes(role));
 async function refresh(){
  if(sample)return;
  try{const response=await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/recovery`,{cache:"no-store"});
   if(!response.ok)throw Error();const data=await response.json();setProposals(data.proposals??[]);setVotes(data.votes??[]);
  }catch{setProposals([]);setVotes([]);setMessage("Current recovery evidence is unavailable. Recovery remains unconfirmed.");}
 }
 useEffect(()=>{void refresh();},[slug,sample]); // eslint-disable-line react-hooks/exhaustive-deps
 async function act(body:object){
  setBusy(true);setMessage("");try{
   const response=await fetch(`/api/v1/workspaces/${encodeURIComponent(slug)}/recovery`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
   const result=await response.json();setMessage(response.ok?"Request recorded. Execution still requires verified recovery, current posture and new action authority.":result.error??"Recovery request rejected.");
   if(response.ok){if(result.credential_id)setCredential(result.credential_id);await refresh();}
  }catch{setMessage("Response unavailable. Refresh to reconcile the recorded state before retrying.");}finally{setBusy(false);}
 }
 return <Section title="Reviewed recovery" description="Containment and reinstatement are separate decisions. Two independent current reviewers must approve the exact remediation scope; downstream confirmation and a fresh normal assessment remain mandatory.">
  {message&&<p role="status" className="mb-4 text-sm text-ink-muted">{message}</p>}
  {sample?<p className="text-sm text-ink-muted">Sample workspace. No recovery requests or live assurance evidence are available here.</p>:<>
   <Button size="sm" onClick={()=>void refresh()} disabled={busy}>Refresh recovery evidence</Button>
   {manageable&&<details className="mt-4 rounded-xl border border-line p-4"><summary className="cursor-pointer font-semibold">Prepare scoped remediation</summary>
    <p className="mt-2 text-sm text-ink-muted">Fresh MFA is required. Rotation copies the prior root delegation scope and invalidates other credentials while the agent remains held. Enter opaque references from the agent record and verified remediation evidence.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
     <Field label="Suspended agent">{(id,describedBy)=><select id={id} aria-describedby={describedBy} className={inputCls} value={agent} onChange={e=>setAgent(e.target.value)}><option value="">Choose an agent</option>{agents.filter(a=>a.status==="suspended").map(a=><option key={a.id} value={a.id}>{a.name} · {a.stableId}</option>)}</select>}</Field>
     <Field label="Prior root delegation reference">{(id,describedBy)=><input id={id} aria-describedby={describedBy} className={inputCls} value={prior} onChange={e=>setPrior(e.target.value)} maxLength={36}/>}</Field>
     <Field label="Rotated workload identity reference">{(id,describedBy)=><input id={id} aria-describedby={describedBy} className={inputCls} value={identity} onChange={e=>setIdentity(e.target.value)} maxLength={200} autoComplete="off"/>}</Field>
     <div className="flex items-end"><ConfirmButton label="Rotate within prior scope" title="Rotate held-agent material?" confirmLabel="Rotate and retain hold" disabled={busy||!agent||!prior||!identity} body="The new material expires within one hour and the prior root delegation deadline. Existing credentials are revoked. This does not release the hold." onConfirm={()=>act({action:"rotate",agentId:agent,delegationId:prior,fingerprint:identity,expiresAt:new Date(Date.now()+3600000).toISOString()})}/></div>
     <Field label="Current rotated credential reference">{(id,describedBy)=><input id={id} aria-describedby={describedBy} className={inputCls} value={credential} onChange={e=>setCredential(e.target.value)} maxLength={36}/>}</Field>
     <Field label="Verified remediation evidence numbers, separated by commas">{(id,describedBy)=><input id={id} aria-describedby={describedBy} className={inputCls} value={evidence} onChange={e=>setEvidence(e.target.value)} maxLength={300}/>}</Field>
    </div>
    <div className="mt-4 flex flex-wrap gap-2"><Button disabled={busy||!agent||!credential} onClick={()=>void act({action:"validate",agentId:agent,credentialId:credential})}>Test held recovery readiness</Button><Button disabled={busy||!agent||!credential||!/^\d+(\s*,\s*\d+)*$/.test(evidence)} onClick={()=>void act({action:"propose",agentId:agent,credentialId:credential,evidenceIds:evidence.split(",").map(v=>Number(v.trim()))})}>Prepare exact recovery proposal</Button></div>
    <p className="mt-2 text-xs text-ink-faint">A completed readiness workflow records its evidence number under Automations. It checks the current held boundary and material; provider remediation and a successful future business action require separate proof.</p>
   </details>}
   <ul className="mt-4 space-y-3">{proposals.map(p=><li key={p.id} className="rounded-xl border border-line p-4">
    <p className="font-semibold">{agents.find(a=>a.id===p.agent_id)?.name??"Scoped agent"} · {p.state.replaceAll("_"," ")}</p>
    <p className="mt-1 text-sm text-ink-muted">{p.state==="pending_ack"?"Downstream release may have occurred; current hold status is unconfirmed. Local admission stays closed until valid acknowledgment.":p.state==="reinstated"?"Recovery acknowledged. Every new action still needs fresh posture, consent and authority.":"The hold remains active during independent review."}</p>
    <p className="mt-1 break-all font-mono text-xs text-ink-faint">Scope {p.scope_hash} · expires {new Date(p.expires_at).toISOString()}</p>
    <details className="mt-2"><summary className="cursor-pointer text-sm">Review exact scope and evidence</summary><pre role="region" aria-label="Exact recovery scope and evidence" tabIndex={0} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(p.scope,null,2)}</pre></details>
    {p.state==="review"&&new Date(p.expires_at).getTime()>Date.now()&&<div className="mt-3 flex flex-wrap gap-2">{["owner","security_admin"].filter(role=>roles.includes(role)).map(slot=><ConfirmButton key={slot} label={votes.some(v=>v.proposal_id===p.id&&v.slot===slot)?`${slot.replaceAll("_"," ")} reviewed`:`Review as ${slot.replaceAll("_"," ")}`} title="Approve this exact recovery scope?" confirmLabel="Record independent review" disabled={busy||votes.some(v=>v.proposal_id===p.id&&v.slot===slot)} body="Fresh MFA and current membership are checked again. One person cannot occupy both review slots. The worker must verify downstream recovery before local admission can resume." onConfirm={()=>act({action:"review",proposalId:p.id,slot,scopeHash:p.scope_hash})}/>)}</div>}
   </li>)}</ul>{!proposals.length&&<p className="mt-3 text-sm text-ink-muted">No visible recovery proposals. Missing evidence never authorizes reinstatement.</p>}
  </>}
 </Section>;
}
