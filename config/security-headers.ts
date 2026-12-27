/* Sem `@/`: o next.config.ts importa este arquivo. */
import type { NextConfig } from "next";
import { photoBaseUrl } from "../lib/supabase/storage";
import { isListed } from "./site";

type HeaderRules = Awaited<ReturnType<NonNullable<NextConfig["headers"]>>>;

/** De onde a página pode carregar cada coisa. Ver docs/decisoes.md, item 43. */
function contentPolicy(supabaseUrl: string | null, isDev: boolean): string {
  const photos = supabaseUrl ? [photoBaseUrl(supabaseUrl)] : [];
  // `http` vira `ws`, e `https` vira `wss`: é o tempo real.
  const database = supabaseUrl
    ? [supabaseUrl, supabaseUrl.replace(/^http/, "ws")]
    : [];

  const rules: Record<string, string[]> = {
    "default-src": ["'self'"],
    // O React só usa `eval` no `next dev`, para mostrar de onde veio um erro.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    // `blob:` é a foto escolhida no painel, antes do envio.
    "img-src": ["'self'", "data:", "blob:", ...photos],
    "connect-src": ["'self'", ...database],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(rules)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

/** Os cabeçalhos de toda resposta. O HTTPS obrigatório (HSTS) é a Vercel que põe. */
export function securityHeaders(
  supabaseUrl: string | null,
  isDev: boolean,
): HeaderRules {
  return [
    {
      source: "/:path*",
      headers: [
        {
          key: "Content-Security-Policy",
          value: contentPolicy(supabaseUrl, isDev),
        },
        // Para navegador antigo, que não conhece `frame-ancestors`.
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        // Vale também para foto e arquivo, que não têm onde pôr o `noindex`.
        ...(isListed() ? [] : [{ key: "X-Robots-Tag", value: "noindex" }]),
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
        },
      ],
    },
    // O endereço do pedido é secreto. Depois da regra geral: a última vale.
    {
      source: "/pedido/:path*",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    },
  ];
}
