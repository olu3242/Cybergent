import {execFileSync} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {isAbsolute,resolve,relative} from "node:path";

/** New captures are write-once and versioned. Earlier receipts are never overwritten. */
export function rc1CaptureRoot() {
  const root=resolve(import.meta.dirname,".."),requested=process.env.CG_RC1_CAPTURE_ROOT;
  if(!requested)throw new Error("CG_RC1_CAPTURE_ROOT is required for evidence capture; historical receipts are immutable");
  const destination=resolve(root,requested),rel=relative(root,destination);
  if(isAbsolute(rel)||rel.startsWith("..")||!rel.replaceAll("\\","/").startsWith("docs/rc1/gap-closure/evidence/"))throw new Error("Capture root must be inside docs/rc1/gap-closure/evidence");
  return destination;
}
export async function captureRc1Case(id:string,data:Record<string,unknown>) {
  if(process.env.CG_CAPTURE_RC1_EVIDENCE!=="1")return;
  if(!/^T\d\d(?:-T\d\d)?$/.test(id))throw new Error("Invalid original case identifier");
  const root=resolve(import.meta.dirname,".."),revision=(cwd:string)=>execFileSync("git",["rev-parse","HEAD"],{cwd,encoding:"utf8"}).trim();
  const receipt={...data,caseId:id,recordedAt:new Date().toISOString(),sourceRevision:revision(root),iwayRevision:revision(process.env.CG_IWAY_INTEGRATION_PATH??resolve(root,"../iway-integration")),backend:process.env.CG_TEST_DATABASE_URL?"real PostgreSQL":"PGlite",hosted:"NOT RUN",humanUat:"NOT RUN"};
  const directory=resolve(rc1CaptureRoot(),"cases");await mkdir(directory,{recursive:true});
  await writeFile(resolve(directory,id+".json"),JSON.stringify(receipt,(_key,value)=>typeof value==="bigint"?value.toString():value,2)+"\n",{flag:"wx"});
}
