import type { Metadata } from "next";
import { Suspense } from "react";
import { ComboSection } from "@/components/admin/combos/combo-section";
import { ProductListSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";

export const metadata: Metadata = { title: "Promoções" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function PromotionsPage() {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Promoções">
      <Suspense
        fallback={<ProductListSkeleton label="Carregando as promoções" />}
      >
        <Promotions />
      </Suspense>
    </AdminPage>
  );
}

async function Promotions() {
  const data = await readPanelProducts();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-[min(0.75rem,4vw)]">
      <ComboSection {...data} now={new Date()} />
    </div>
  );
}
