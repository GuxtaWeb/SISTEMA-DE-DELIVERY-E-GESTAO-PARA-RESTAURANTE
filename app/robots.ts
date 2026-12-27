import type { MetadataRoute } from "next";
import { isListed, siteUrl } from "@/config/site";

/**
 * Quem barra os buscadores é o `noindex` (ver `isListed`): bloqueados aqui,
 * eles nem chegariam a lê-lo.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: isListed() ? new URL("/sitemap.xml", siteUrl).href : undefined,
  };
}
