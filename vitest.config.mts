import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    setupFiles: ["src/test/setup.ts"],
    // Some tests drive a kart or a digger from a hundred places: a few seconds each, and many times that on a busy machine.
    testTimeout: 60_000,
    // And some have all nineteen islands got ready for them first.
    hookTimeout: 60_000,
  },
});
