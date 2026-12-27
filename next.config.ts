import type { NextConfig } from "next";
// Caminho relativo: o `@/` não vale neste arquivo.
import { securityHeaders } from "./config/security-headers";
import { getSupabaseEnv } from "./lib/supabase/env";
import { photoBaseUrl } from "./lib/supabase/storage";

const supabase = getSupabaseEnv();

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
  // Só para `npm run check:bundle`, que faz o build sem trocar o `.next` de quem está no ar.
  ...(process.env.BUILD_DIST_DIR && { distDir: process.env.BUILD_DIST_DIR }),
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
