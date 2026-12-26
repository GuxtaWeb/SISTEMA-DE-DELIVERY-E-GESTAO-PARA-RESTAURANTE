import type { Metadata } from "next";
import { CartScreen } from "@/components/store/cart/cart-screen";
import { StoreHeader } from "@/components/store/header/store-header";
import { SiteFooter } from "@/components/store/site-footer";
import { getCatalog } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = {
  title: "Seu carrinho",
  robots: { index: false },
};

export default async function CartPage() {
  const [{ categories }, restaurant] = await Promise.all([
    getCatalog(),
    getRestaurant(),
  ]);
  const { delivery, acceptsPickup } = restaurant;

  return (
    <>
      <StoreHeader />
      {/* Com esta altura, o rodapé não aparece para depois ser empurrado. */}
      <main className="section min-h-svh lg:pb-24">
        <h1 className="pt-6 pb-2 font-display text-[clamp(2rem,8vw,3.25rem)]/[1.05] tracking-[-0.012em] max-[19rem]:text-[14vw]/[1.05] lg:pt-10 lg:pb-4">
          Seu carrinho
        </h1>
        <CartScreen fulfillment={{ delivery, acceptsPickup }} />
      </main>
      <SiteFooter restaurant={restaurant} categories={categories} />
    </>
  );
}
