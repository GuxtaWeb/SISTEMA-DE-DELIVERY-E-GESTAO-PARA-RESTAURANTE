import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductEditor } from "@/components/admin/products/product-editor";
import { ProductFormSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";

export const metadata: Metadata = { title: "Novo produto" };

export const instant = false;

export default async function NewProductPage() {
  await requireAdmin();

  return (
    <AdminPage title="Novo produto">
      <Suspense fallback={<ProductFormSkeleton />}>
        <Editor />
      </Suspense>
    </AdminPage>
  );
}

async function Editor() {
  const { categories, optionGroups, timeZone } = await readPanelProducts();

  if (categories.length === 0) {
    return (
      <div className="mx-auto max-w-sm px-5 py-16 text-center">
        <p className="text-lg font-semibold text-balance">
          Crie uma categoria antes.
        </p>
        <p className="mt-1 mb-5 text-pretty text-muted-foreground">
          Todo produto fica em uma categoria, como Lanches ou Bebidas.
        </p>
        <Link
          href="/admin/categorias/nova"
          className={buttonVariants({ size: "lg", className: wrap.button })}
        >
          Criar a primeira categoria
        </Link>
      </div>
    );
  }

  return (
    <ProductEditor
      categories={categories}
      optionGroups={optionGroups}
      timeZone={timeZone}
    />
  );
}
