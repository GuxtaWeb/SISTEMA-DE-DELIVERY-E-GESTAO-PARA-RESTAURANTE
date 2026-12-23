import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

/** Do .env.local, só as variáveis públicas; o que já está no ambiente vence. */
function publicEnvFromFile(): Record<string, string> {
  const file = `${root}.env.local`;
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    Object.entries(parseEnv(readFileSync(file, "utf8"))).filter(
      (entry): entry is [string, string] =>
        entry[0].startsWith("NEXT_PUBLIC_SUPABASE_") &&
        !(entry[0] in process.env),
    ),
  );
}

// Testes que precisam de um banco no ar: `npm run db:test` usa o local, e
// `npm run db:test:remoto`, o de verdade, só com as provas que não gravam.
export default defineConfig(({ mode }) => {
  const isRemote = mode === "remoto";
  // Contra o banco de verdade, a chave secreta não chega aos testes.
  if (isRemote) delete process.env.SUPABASE_SECRET_KEY;

  return {
    ...(isRemote && { envDir: false as const }),
    resolve: {
      alias: {
        "@": root,
        // Como em vitest.config.mts: fora do Next não há quem resolva `server-only`.
        "server-only": `${root}node_modules/next/dist/compiled/server-only/empty.js`,
      },
    },
    test: {
      include: [
        isRemote
          ? "tests/db/somente-leitura.test.ts"
          : "tests/db/**/*.test.ts",
      ],
      // O banco é um só: demonstracao.test.ts compara tudo o que o visitante vê,
      // e o produto de prova de outro arquivo, ao mesmo tempo, o quebraria.
      fileParallelism: false,
      env: { TZ: "Asia/Tokyo", ...(isRemote && publicEnvFromFile()) },
    },
  };
});
