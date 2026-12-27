import type { Metadata } from "next";
import Link from "next/link";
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
import { INVITE, NO_MENU } from "@/components/store/menu/menu-topics";
import { PaperEdge } from "@/components/store/paper-edge";
import { SiteFooter } from "@/components/store/site-footer";
import { StageMessage } from "@/components/store/stage-message";
import { buttonVariants } from "@/components/ui/button";
import { nameLines } from "@/lib/brand/name-lines";
import { viewPrice } from "@/lib/catalog/price-view";
import { getCatalog } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";
import { getShowcase } from "@/services/showcase";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [showcase, catalog, restaurant] = await Promise.all([
    getShowcase(),
    getCatalog(),
    getRestaurant(),
  ]);
  // Sem produto, o slide levaria a um cardápio vazio.
  const hasMenu = catalog.products.length > 0;
  const slides = hasMenu ? showcase : [];
  const available = catalog.products.filter((product) => product.isAvailable);

  return (
    <>
      <main>
        {/* Sem banner, o título do aviso já é o h1 da página. */}
        {slides.length > 0 && (
          <h1 className="sr-only">{restaurant.name}: cardápio, pedidos e entrega</h1>
        )}
        {/* Por cima da barra do carrinho, que taparia os botões daqui. */}
        <div data-above-bars className="relative z-45">
          {slides.length > 0 ? (
            // A página fica guardada ao navegar, com o slide em que estava: se a
            // lista mudar, o banner recomeça em vez de apontar para quem sumiu.
            <Banner
              key={slides.map(({ id }) => id).join()}
              slides={slides}
              header={<StoreHeader />}
            />
          ) : (
            <StageMessage
              scene="brasa"
              title={nameLines(restaurant.name, { fits: 9 })}
              text={hasMenu ? INVITE : NO_MENU}
              action={
                hasMenu && (
                  <Link
                    href="/cardapio"
                    className={buttonVariants({ variant: "scene", size: "lg" })}
                  >
                    Ver o cardápio
                  </Link>
                )
              }
            />
          )}
          <PaperEdge side="top" className="text-background" />
        </div>
        {/* Assim que o banner sai, a navegação e o carrinho ficam à mão. */}
        <div
          data-top-bar
          className="sticky top-0 z-30 border-b border-foreground/8 bg-background"
        >
          <StoreHeader navLabel="Principal, na barra fixa" />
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
