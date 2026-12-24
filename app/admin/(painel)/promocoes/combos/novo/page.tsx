import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComboEditor } from "@/components/admin/combos/combo-editor";
import { ProductFormSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";

export const metadata: Metadata = { title: "Novo combo" };

export const instant = false;

export default async function NewComboPage() {
  await requireAdmin();

  return (
    <AdminPage title="Novo combo">
      <Suspense
        fallback={<ProductFormSkeleton label="Carregando o combo" />}
      >
        <Editor />
      </Suspense>
    </AdminPage>
  );
}

async function Editor() {
  const { products, categories, timeZone } = await readPanelProducts();

  // Um combo é feito de produtos, e produto fica em categoria.
  if (!products.some(({ kind }) => kind === "simple")) {
    return (
      <div className="mx-auto max-w-sm px-5 py-16 text-center">
        <p className="text-lg font-semibold text-balance">
          Crie um produto antes.
        </p>
        <p className="mt-1 mb-5 text-pretty text-muted-foreground">
          O combo reúne produtos que já estão no cardápio.
        </p>
        <Link
          href="/admin/produtos/novo"
          className={buttonVariants({ size: "lg", className: wrap.button })}
        >
          Criar um produto
        </Link>
      </div>
    );
  }

  return (
    <ComboEditor
      products={products}
      categories={categories}
      timeZone={timeZone}
    />
  );
}
