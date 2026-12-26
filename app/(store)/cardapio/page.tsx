import type { Metadata } from "next";
import Link from "next/link";
import { CartBar } from "@/components/store/cart/cart-bar";
import { StoreHeader } from "@/components/store/header/store-header";
import { MenuBrowser } from "@/components/store/menu/menu-browser";
import {
  describeMenu,
  listTopics,
  NO_MENU,
} from "@/components/store/menu/menu-topics";
import { ProductCard } from "@/components/store/product/product-card";
import { SiteFooter } from "@/components/store/site-footer";
import { StageMessage } from "@/components/store/stage-message";
import { StoreStatus } from "@/components/store/store-status";
import { buttonVariants } from "@/components/ui/button";
import { toMenuEntry } from "@/lib/catalog/menu-filter";
import { getCatalog } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";

export async function generateMetadata(): Promise<Metadata> {
  const { categories } = await getCatalog();

  return {
    title: "Cardápio",
    description: describeMenu(categories),
    // Os filtros mudam o endereço, mas a página é uma só.
    alternates: { canonical: "/cardapio" },
  };
}

export default async function MenuPage() {
  const [catalog, restaurant] = await Promise.all([
    getCatalog(),
    getRestaurant(),
  ]);

  if (catalog.products.length === 0) {
    return (
      <>
        <main>
          <StageMessage
            scene="brasa"
            title={["Cardápio", "a caminho"]}
            text={NO_MENU}
            action={
              <Link
                href="/"
                className={buttonVariants({ variant: "scene", size: "lg" })}
              >
                Voltar ao início
              </Link>
            }
          />
        </main>
        <SiteFooter restaurant={restaurant} categories={[]} />
        <CartBar />
      </>
    );
  }

  const entries = catalog.categories.flatMap((category) =>
    catalog.products
      .filter(({ categoryId }) => categoryId === category.id)
      .map((product) => ({ product, entry: toMenuEntry(product, category) })),
  );

  return (
    <>
      <main>
        <MenuBrowser
          topics={listTopics(catalog)}
          items={entries.map(({ product, entry }, index) => ({
            entry,
            // Os primeiros já aparecem ao abrir a página.
            card: <ProductCard product={product} isUrgent={index < 2} />,
          }))}
          header={<StoreHeader />}
          status={<StoreStatus operation={restaurant.operation} />}
        />
      </main>
      <SiteFooter restaurant={restaurant} categories={catalog.categories} />
      <CartBar />
    </>
  );
}
