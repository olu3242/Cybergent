export interface PostgresControlResult {exitCode:number|null;timedOut:boolean;controllerStarted:boolean;controllerExitObserved:boolean;terminationRequested?:boolean;error?:string;signal?:string;}
export interface PostgresCleanupReceipt {
 recordedAt:string;disposable:true;outputDirectory:string;scratch:string;
 clusters:Array<{name:string;attempts:Array<PostgresControlResult&{mode:'fast'|'immediate';verifiedStopped:boolean}>;statusChecks:Array<PostgresControlResult&{pidFileAbsent:true}>;verifiedStopped:boolean;error?:string}>;
 removed:boolean;forcedShutdownUsed:boolean;verified:boolean;removalError?:string;
}
export interface OwnedPostgresWorkspace {
 outputDirectory:string;scratch:string;
 registerCluster(name:string):string;
 start(name:string,options:{port:number}):Promise<{port:number;pid:number}>;
 cleanup():Promise<PostgresCleanupReceipt>;
}
export function runPostgresControl(binary:string,args:string[],options?:{timeoutMs?:number}):Promise<PostgresControlResult>;
export function createOwnedPostgresWorkspace(options:{outputDirectory:string;prefix?:'native-'|'physical-';pgBin?:string;
 control?:(binary:string,args:string[],options:{timeoutMs:number})=>Promise<PostgresControlResult>;
 stopWaitSeconds?:number;controllerTimeoutMs?:number;
}):Promise<OwnedPostgresWorkspace>;
