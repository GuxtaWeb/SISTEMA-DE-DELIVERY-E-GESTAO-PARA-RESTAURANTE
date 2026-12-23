import { getCatalog } from "@/services/catalog";

/** Todo produto do cardápio fica pronto na publicação: página e imagem. */
export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.map(({ slug }) => ({ slug }));
}
