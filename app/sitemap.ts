import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";
import { getCatalog } from "@/services/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products } = await getCatalog();
  const paths = [
    "/",
    "/cardapio",
    ...products.map(({ slug }) => `/produto/${slug}`),
  ];

  return paths.map((path) => ({ url: new URL(path, siteUrl).href }));
}
