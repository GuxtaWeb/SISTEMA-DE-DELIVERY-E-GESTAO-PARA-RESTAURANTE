import type { Metadata } from "next";
import { Banner } from "@/components/store/banner/banner";
import { CartBar } from "@/components/store/cart/cart-bar";
import { StoreHeader } from "@/components/store/header/store-header";
import { BestSellers } from "@/components/store/home/best-sellers";
import { CategoryPots } from "@/components/store/home/category-pots";
import { ComboStages } from "@/components/store/home/combo-stages";
import { FeaturedPosters } from "@/components/store/home/featured-posters";
import { OffersBand } from "@/components/store/home/offers-band";
import { QuickFacts } from "@/components/store/home/quick-facts";
import { VisitInfo } from "@/components/store/home/visit-info";
import { PaperEdge } from "@/components/store/paper-edge";
import { SiteFooter } from "@/components/store/site-footer";
import { brand } from "@/config/brand";
import { viewPrice } from "@/lib/catalog/price-view";
import { getCatalog } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";
import { getShowcase } from "@/services/showcase";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [slides, catalog, restaurant] = await Promise.all([
    getShowcase(),
    getCatalog(),
    getRestaurant(),
  ]);
  const available = catalog.products.filter((product) => product.isAvailable);

  return (
    <>
      <main>
        <h1 className="sr-only">{brand.name}: cardápio, pedidos e entrega</h1>
        {/* Por cima da barra do carrinho, que taparia as setas e a pausa. */}
        <div data-above-bars className="relative z-45">
          <Banner slides={slides} header={<StoreHeader />} />
          <PaperEdge side="top" className="text-background" />
        </div>
        {/* Assim que o banner sai, a navegação e o carrinho ficam à mão. */}
        <div
          data-top-bar
          className="sticky top-0 z-30 border-b border-foreground/8 bg-background"
        >
          <StoreHeader />
        </div>
        <QuickFacts restaurant={restaurant} />
        <div className="space-y-20 pt-10 sm:space-y-28 sm:pt-14">
          <CategoryPots catalog={catalog} />
          <FeaturedPosters products={available.filter((p) => p.isFeatured)} />
          <BestSellers products={available.filter((p) => p.isBestSeller)} />
          <OffersBand
            products={available.filter(
              (product) => viewPrice(product).originalCents !== null,
            )}
          />
          <ComboStages products={catalog.products} />
          <VisitInfo restaurant={restaurant} />
        </div>
      </main>
      <SiteFooter restaurant={restaurant} categories={catalog.categories} />
      <CartBar />
    </>
  );
}
