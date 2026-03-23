import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/tests/**/*.test.ts"],
    testTimeout: 10_000,
    hookTimeout: 10_000,
    pool: "forks",
    fileParallelism: false,
    globalSetup: ["src/tests/setup.ts"],
  },
});
