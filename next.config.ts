import type { NextConfig } from "next";
// Caminho relativo: o `@/` não vale neste arquivo.
import { securityHeaders } from "./config/security-headers";
import { getSupabaseEnv } from "./lib/supabase/env";
import { photoBaseUrl } from "./lib/supabase/storage";

const supabase = getSupabaseEnv();

// Só para `check:bundle` e `e2e`, que fazem o build sem trocar o `.next` de quem está no ar.
const sideBuildDir = process.env.BUILD_DIST_DIR;

const nextConfig: NextConfig = {
  // Páginas prontas com partes dinâmicas em <Suspense>. Ver docs/decisoes.md, item 8.
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: () =>
    securityHeaders(
      supabase?.url ?? null,
      process.env.NODE_ENV === "development",
    ),
  // Os tipos quem confere é o `npm run typecheck`.
  ...(sideBuildDir && {
    distDir: sideBuildDir,
    typescript: { ignoreBuildErrors: true },
  }),
  // Com banco, o Next otimiza só as fotos do Storage dele.
  ...(supabase && {
    images: {
      remotePatterns: [new URL(`${photoBaseUrl(supabase.url)}**`)],
      maximumRedirects: 0,
      // http só é aceito neste computador: é o banco local.
      dangerouslyAllowLocalIP: supabase.url.startsWith("http:"),
    },
  }),
  experimental: {
    // Atualizações de segurança são vistas com `npm audit`, não por lembretes
    // que o Next.js escreveria no projeto.
    agentUpgrade: false,
    // Um processo por núcleo esgota a memória de um computador comum, ao lado do banco.
    ...(sideBuildDir && { cpus: 2 }),
  },
  // O `next dev` escreveria no terminal os argumentos de cada ação: um objeto sai com nome
  // e telefone. A senha da entrada, em FormData, sai como `{}`.
  logging: { serverFunctions: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
