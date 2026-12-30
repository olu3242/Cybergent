import { defineConfig } from "vitest/config";
import path from "node:path";
// Bound local assurance concurrency without altering any production timeout,
// authorization, native admission, lease, approval or MFA limit.
const requestedWorkers=process.env.CG_TEST_MAX_WORKERS;
if(requestedWorkers!==undefined&&!/^[1-4]$/.test(requestedWorkers))throw new Error("CG_TEST_MAX_WORKERS must be an integer from1 through4");
const maxWorkers=requestedWorkers===undefined?4:Number(requestedWorkers);

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  // Test actual server components without changing Next's production JSX setting.
  oxc: { jsx: { runtime: "automatic" } },
  // Each database file creates an isolated migrated instance; bound file workers to avoid
  // exhausting local memory/CPU. Explicit multi-session concurrency tests remain concurrent.
  test: { include: ["tests/**/*.test.ts"], environment: "node", maxWorkers,
    testTimeout: 15_000, hookTimeout: 60_000 },
});
