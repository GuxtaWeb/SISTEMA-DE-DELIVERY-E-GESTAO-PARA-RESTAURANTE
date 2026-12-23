import { getCatalog } from "@/services/catalog";

/** O banco não aceita "_" em slug: este endereço nunca é de um prato. */
const NO_PRODUCTS = "__sem-produtos__";

/** Todo produto do cardápio fica pronto na publicação: página e imagem. */
export async function generateStaticParams() {
  const { products } = await getCatalog();
  // Lista vazia quebra o build; o endereço reservado cai em notFound.
  return products.length
    ? products.map(({ slug }) => ({ slug }))
    : [{ slug: NO_PRODUCTS }];
}
