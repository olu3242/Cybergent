import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  // Test actual server components without changing Next's production JSX setting.
  oxc: { jsx: { runtime: "automatic" } },
  // Each database file creates an isolated migrated instance; bound file workers to avoid
  // exhausting local memory/CPU. Explicit multi-session concurrency tests remain concurrent.
  test: { include: ["tests/**/*.test.ts"], environment: "node", maxWorkers: 4,
    testTimeout: 15_000, hookTimeout: 60_000 },
});
