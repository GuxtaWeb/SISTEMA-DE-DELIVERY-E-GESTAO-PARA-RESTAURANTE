import type { Metadata } from "next";
import { CheckoutScreen } from "@/components/store/checkout/checkout-screen";
import { StoreHeader } from "@/components/store/header/store-header";
import { SiteFooter } from "@/components/store/site-footer";
import { getCatalog } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = {
  title: "Fechar pedido",
  robots: { index: false },
};

export default async function CheckoutPage() {
  const [{ categories }, restaurant] = await Promise.all([
    getCatalog(),
    getRestaurant(),
  ]);

  return (
    <>
      <CheckoutScreen restaurant={restaurant} header={<StoreHeader />} />
      <SiteFooter restaurant={restaurant} categories={categories} />
    </>
  );
}
