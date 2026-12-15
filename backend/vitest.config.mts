import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    dir: "./src/tests",
    environment: "node",
    fileParallelism: false,
    testTimeout: 15000,
  },
});
