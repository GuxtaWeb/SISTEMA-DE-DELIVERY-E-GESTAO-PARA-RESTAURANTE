import type { Metadata } from "next";
import { Suspense } from "react";
import { SlideEditor } from "@/components/admin/banner/slide-editor";
import { ProductFormSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";
import { readPanelSlides } from "@/services/panel-slides";

export const metadata: Metadata = { title: "Novo slide" };

export const instant = false;

export default async function NewSlidePage() {
  await requireAdmin();

  return (
    <AdminPage title="Novo slide">
      <Suspense fallback={<ProductFormSkeleton label="Carregando o slide" />}>
        <Editor />
      </Suspense>
    </AdminPage>
  );
}

async function Editor() {
  const [slides, { products, categories }] = await Promise.all([
    readPanelSlides(),
    readPanelProducts(),
  ]);
  return (
    <SlideEditor slides={slides} products={products} categories={categories} />
  );
}
