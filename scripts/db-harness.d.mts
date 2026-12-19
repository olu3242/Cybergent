export interface HarnessDatabase {
  exec(sql:string):Promise<unknown>;
  query<T = Record<string,any>>(sql:string,params?:unknown[]):Promise<{rows:T[];fields:{name:string}[]}>; // eslint-disable-line @typescript-eslint/no-explicit-any
  close():Promise<void>;
}
export function createDb(opts?: { log?: (m: string) => void; beforeMigration?: (context: { db: HarnessDatabase; file: string }) => Promise<void> }): Promise<{
  db: HarnessDatabase;
  as<T>(user: string | null, fn: () => Promise<T>, opts?: { aal2?: boolean; mfaAgeSeconds?: number }): Promise<T>;
  service<T>(fn: () => Promise<T>): Promise<T>;
  one<T = any>(sql: string, params?: unknown[]): Promise<T>; // eslint-disable-line @typescript-eslint/no-explicit-any
}>;
