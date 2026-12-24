import type { Metadata } from "next";
import { Suspense } from "react";
import {
  NewProductLink,
  ProductList,
} from "@/components/admin/products/product-list";
import { ProductListSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";

export const metadata: Metadata = { title: "Produtos" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function ProductsPage() {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage
      title="Produtos"
      tools={<NewProductLink label="Novo produto" />}
    >
      <Suspense fallback={<ProductListSkeleton />}>
        <Products />
      </Suspense>
    </AdminPage>
  );
}

async function Products() {
  const data = await readPanelProducts();
  return <ProductList {...data} now={new Date().toISOString()} />;
}
