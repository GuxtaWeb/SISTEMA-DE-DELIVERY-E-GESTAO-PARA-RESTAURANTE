import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { siteUrl } from "@/config/site";

/**
 * Com a marca provisória, quem barra os buscadores é o `noindex` das páginas
 * (ver o layout da loja): bloqueada aqui, eles nem chegariam a ler o aviso.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: brand.isProvisional
      ? undefined
      : new URL("/sitemap.xml", siteUrl).href,
  };
}
