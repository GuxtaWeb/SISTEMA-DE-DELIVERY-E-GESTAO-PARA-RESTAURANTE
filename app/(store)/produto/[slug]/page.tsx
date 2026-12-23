import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CartBar } from "@/components/store/cart/cart-bar";
import { StoreHeader } from "@/components/store/header/store-header";
import { SectionTitle } from "@/components/store/home/section-title";
import { ProductCard } from "@/components/store/product/product-card";
import { ProductIntro } from "@/components/store/product/product-intro";
import { ProductScreen } from "@/components/store/product/product-screen";
import { ProductSkeleton } from "@/components/store/product/product-skeleton";
import { ProductStage } from "@/components/store/product/product-stage";
import { SiteFooter } from "@/components/store/site-footer";
import { suggestWith } from "@/lib/catalog/suggestions";
import { getCatalog, getProduct } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";

export { generateStaticParams } from "./params";

type Props = Pick<PageProps<"/produto/[slug]">, "params">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Não encontramos este prato" };

  const { slug, name, description } = product;
  return {
    title: name,
    description,
    // `?item=` só diz qual item do carrinho está sendo editado.
    alternates: { canonical: `/produto/${slug}` },
  };
}

/** O `params` só é lido dentro do Suspense: o esqueleto serve a todo produto. */
export default async function ProductPage({ params }: Props) {
  const [{ categories }, restaurant] = await Promise.all([
    getCatalog(),
    getRestaurant(),
  ]);

  return (
    <>
      <main>
        <Suspense fallback={<ProductSkeleton />}>
          <Details params={params} />
        </Suspense>
      </main>
      {/* Aqui dentro, a barra do carrinho só aparece depois que a do produto sai. */}
      <div>
        <Suspense>
          <Suggestions params={params} />
        </Suspense>
        <SiteFooter restaurant={restaurant} categories={categories} />
        <CartBar />
      </div>
    </>
  );
}

async function Details({ params }: Props) {
  const { slug } = await params;
  const { categories, products } = await getCatalog();
  const product = products.find((candidate) => candidate.slug === slug);
  const category = categories.find(({ id }) => id === product?.categoryId);
  if (!product || !category) notFound();

  return (
    <ProductScreen
      product={product}
      category={category}
      header={<StoreHeader />}
      stage={<ProductStage product={product} />}
      intro={<ProductIntro product={product} products={products} />}
    />
  );
}

async function Suggestions({ params }: Props) {
  const { slug } = await params;
  const { products } = await getCatalog();
  const product = products.find((candidate) => candidate.slug === slug);
  const suggestions = product ? suggestWith(product, products, 4) : [];
  if (suggestions.length === 0) return null;

  return (
    <aside aria-labelledby="leve-junto" className="section py-16 sm:py-24">
      <SectionTitle id="leve-junto" title="Leve junto" />
      <ul className="mt-9 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {suggestions.map((suggestion) => (
          <li key={suggestion.id}>
            <ProductCard product={suggestion} />
          </li>
        ))}
      </ul>
    </aside>
  );
}
