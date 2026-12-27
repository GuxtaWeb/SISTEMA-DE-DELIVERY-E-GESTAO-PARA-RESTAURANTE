/* Sem `@/`: o next.config.ts importa este arquivo. */
import { brand } from "./brand";

// A Vercel informa o endereço de produção sem o `https://`. Ele muda sozinho
// quando o domínio próprio é ligado.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

/** Endereço público, usado em metadados e em links absolutos. */
export const siteUrl = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ||
    (vercelHost ? `https://${vercelHost}` : "http://localhost:3100"),
);

/**
 * Se os buscadores podem listar a loja: só com a marca definitiva, e só no
 * site publicado. O endereço de teste de cada ramo nunca aparece.
 */
export const isListed = () =>
  !brand.isProvisional && process.env.VERCEL_ENV === "production";
