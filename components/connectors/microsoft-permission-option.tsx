"use client";
import {useState} from "react";
import {Button} from "@/components/ui/button";
import {Field,inputCls} from "@/components/admin/kit";
import type {Microsoft365PermissionPolicy} from "@/lib/connectors/contracts";

export function MicrosoftPermissionOption({connectionId,revision,approvedScopes,policy,enabledUntil,enabled,busy,canConfigure,change}:{
 connectionId:string;revision:number;approvedScopes:string[];policy:Microsoft365PermissionPolicy|null;enabledUntil:string;enabled:boolean;busy:boolean;canConfigure:boolean;change:(body:object)=>Promise<void>;
}){
 const [ids,setIds]=useState(""),[delegated,setDelegated]=useState(false);
 return <details className="mt-3 rounded-lg border border-line p-3">
  <summary className="cursor-pointer text-sm font-medium">Optional Microsoft permission inventory · {policy?"owner scope configured":"off"}</summary>
  <p className="mt-2 text-sm text-ink-muted">Provider-observed permission candidates grant no AI identity, human approval or business authority. At most five explicitly approved service principals are inspected. No Microsoft writes or revocations are supported.</p>
  <p className="mt-2 break-words text-xs text-ink-faint">{policy?`Approved until ${policy.approvedUntil}; revision ${policy.installationRevision}. Application roles${policy.includeDelegatedGrants?" and delegated grants":" only"}. Expiry or authority changes require fresh owner configuration.`:"The standard inventory does not enumerate permissions. Empty permission lists do not prove that a workload has no permissions."}</p>
  {canConfigure&&<form className="mt-3 space-y-3" onSubmit={e=>{e.preventDefault();void change({operation:"microsoft_permissions",connectionId,revision,servicePrincipalIds:ids.split(/[\s,]+/).filter(Boolean),includeDelegatedGrants:delegated,enabledUntil:new Date(Math.min(Date.parse(enabledUntil),Date.now()+86400000)).toISOString()});}}>
   <Field label="Approved service-principal object IDs" hint="One to five GUIDs, separated by commas. IDs must be observed in this installation; no app/client IDs or user identifiers.">{(id,h)=><textarea id={id} aria-describedby={h} required value={ids} onChange={e=>setIds(e.currentTarget.value)} maxLength={185} className={inputCls}/>}</Field>
   <label className="flex items-start gap-2 text-sm text-ink-muted"><input type="checkbox" checked={delegated} disabled={!approvedScopes.includes("Directory.Read.All")} onChange={e=>setDelegated(e.currentTarget.checked)}/><span>Also read delegated grants. Requires Directory.Read.All to have been explicitly approved on this source and credential; this option never widens it.</span></label>
   <p className="text-xs text-ink-faint">A current owner, enrolled MFA and fresh MFA are required. This approval lasts at most 24 hours and ends with the source authorization if sooner.</p>
   <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={busy||!enabled}>Approve optional read targets</Button>{policy&&<Button type="button" size="sm" disabled={busy||!enabled} onClick={()=>void change({operation:"microsoft_permissions",connectionId,revision,servicePrincipalIds:[],includeDelegatedGrants:false,enabledUntil:new Date(Date.now()+60000).toISOString()})}>Disable optional reads</Button>}</div>
  </form>}
 </details>;
}
