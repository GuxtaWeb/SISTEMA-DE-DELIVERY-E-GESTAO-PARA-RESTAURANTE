import type { Metadata } from "next";
import { StoreHeader } from "@/components/store/header/store-header";
import { PrivacyPolicy } from "@/components/store/privacy/privacy-policy";
import { SiteFooter } from "@/components/store/site-footer";
import { privacyApprovedOn } from "@/config/privacy";
import { getCatalog } from "@/services/catalog";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "O que a loja guarda de quem faz um pedido e como pedir para apagar.",
  // O rascunho não vai para os buscadores.
  ...(!privacyApprovedOn && { robots: { index: false } }),
};

export default async function PrivacyPage() {
  const [{ categories }, restaurant] = await Promise.all([
    getCatalog(),
    getRestaurant(),
  ]);

  return (
    <>
      <StoreHeader />
      <main className="section min-h-svh pb-16 lg:pb-24">
        <h1 className="pt-6 pb-2 font-display text-[clamp(2rem,8vw,3.25rem)]/[1.05] tracking-[-0.012em] wrap-anywhere max-[19rem]:text-[11vw]/[1.05] lg:pt-10 lg:pb-4">
          Política de privacidade
        </h1>
        <PrivacyPolicy
          restaurant={restaurant}
          approvedOn={privacyApprovedOn}
        />
      </main>
      <SiteFooter restaurant={restaurant} categories={categories} />
    </>
  );
}
