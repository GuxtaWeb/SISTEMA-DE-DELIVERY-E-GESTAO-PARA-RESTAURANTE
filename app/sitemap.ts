import type { MetadataRoute } from "next";
import { PRIVACY_PATH, privacyApprovedOn } from "@/config/privacy";
import { siteUrl } from "@/config/site";
import { getCatalog } from "@/services/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products } = await getCatalog();
  const paths = [
    "/",
    "/cardapio",
    ...(privacyApprovedOn ? [PRIVACY_PATH] : []),
    ...products.map(({ slug }) => `/produto/${slug}`),
  ];

  return paths.map((path) => ({ url: new URL(path, siteUrl).href }));
}
