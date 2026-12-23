import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Testes que precisam do Supabase local no ar: rodam só por `npm run db:test`.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["tests/db/**/*.test.ts"],
    passWithNoTests: true,
    env: { TZ: "Asia/Tokyo" },
  },
});
