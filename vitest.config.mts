import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
    // Fuso de propósito longe do restaurante: conta que usar o relógio da
    // máquina, em vez do fuso configurado, falha aqui e não na Vercel.
    env: { TZ: "Asia/Tokyo" },
  },
});
