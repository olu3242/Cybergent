export type SourceKind="cybergents"|"iway";
export type SourceEntry={file:string;mode:string;blob:string;bytes:number;sha256:string;normalizedLfSha256?:string};
export type SourceInventory={format:"cybergents-complete-source-inventory";version:1;kind:SourceKind;source:string;selectionPolicy:string;untrackedPolicy:string;entries:SourceEntry[];migrations:SourceEntry[];excludedGitlinks:{file:string;commit:string;classification:string}[];sourceDigest:string;migrationDigest:string;assurance:string};
export type SourceVerification={source:string;observedHead:string;expectedImplementationIsAncestor:true;headIsFrozenImplementation:boolean;inventoryCoverage:"COMPLETE_TRACKED_SOURCE";sourceFiles:number;textFiles:number;binaryFiles:number;migrationEntries:number;excludedGitlinks:number;sourceDigest:string;migrationDigest:string;currentCandidateSourceReady:true;acceptanceGranted:false};
export function readRepositoryFile(workspace:string,file:string,options?:{maxBytes?:number}):Buffer;
export function snapshotSource(workspace:string,source:string,options?:{kind?:SourceKind}):SourceInventory;
export function verifySource(workspace:string,inventory:SourceInventory):SourceVerification;
