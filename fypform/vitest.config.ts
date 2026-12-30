import { defineConfig } from "vitest/config";
export default defineConfig({ test: {
  include: ["server/**/*.test.ts", "shared/**/*.test.ts"],
  coverage: { provider: "v8", thresholds: { lines: 75, statements: 75, branches: 75 }, reporter: ["text", "html", "json-summary"], include: ["server/**/*.ts", "shared/**/*.ts"], exclude: ["**/*.test.ts", "server/_core/index.ts", "server/_core/vite.ts"] },
} });
