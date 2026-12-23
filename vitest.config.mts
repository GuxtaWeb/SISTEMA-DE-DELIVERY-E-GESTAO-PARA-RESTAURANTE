import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // Fora do Next não há quem resolva `server-only`; no teste ele é vazio.
      "server-only": fileURLToPath(
        new URL(
          "node_modules/next/dist/compiled/server-only/empty.js",
          import.meta.url,
        ),
      ),
    },
  },
  test: {
    include: ["**/*.test.ts"],
    // `.claude` guarda outras worktrees; `tests/db` precisa do banco (vitest.db.config.mts).
    exclude: ["node_modules/**", ".next/**", ".claude/**", "tests/db/**"],
    // Fuso de propósito longe do restaurante: conta que usar o relógio da
    // máquina, em vez do fuso configurado, falha aqui e não na Vercel.
    env: { TZ: "Asia/Tokyo" },
  },
});
