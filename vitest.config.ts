import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // The random tests take a few seconds, and the machines on GitHub are slower than a laptop.
  test: { include: ["tests/**/*.test.ts"], testTimeout: 60_000 },
});
