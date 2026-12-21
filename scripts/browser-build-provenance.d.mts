export interface BuildInventory {buildId:string;entries:{file:string;bytes:number;sha256:string}[];digest:string}
export interface SourceState {source:string;sourceDirty:boolean;sourceInputDigest:string;sourceInputCount:number}
export interface BuildReceipt {version:number;command:string;exitCode:number;sourceRevision:string;sourceDirty:boolean;sourceInputDigest:string;sourceInputCount:number;startedAt:string;finishedAt:string;build:BuildInventory}
export function inspectBuild(directory:string):Promise<BuildInventory>;
export function inspectSource(root?:string):Promise<SourceState>;
export function assertBuildReceipt(receipt:BuildReceipt,source:SourceState,build:BuildInventory):void;
export function requireBuildReceipt(path:string,root?:string):Promise<{receipt:BuildReceipt;bytes:Buffer;sha256:string;path:string}>;
