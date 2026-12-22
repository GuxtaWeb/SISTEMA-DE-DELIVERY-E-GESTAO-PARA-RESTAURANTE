import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Páginas prontas com partes dinâmicas em <Suspense>. Ver docs/decisoes.md, item 8.
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Atualizações de segurança são vistas com `npm audit`, não por lembretes
    // que o Next.js escreveria no projeto.
    agentUpgrade: false,
  },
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
