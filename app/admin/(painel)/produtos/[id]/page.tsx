import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import {
  BackToProducts,
  ProductEditor,
} from "@/components/admin/products/product-editor";
import { ProductFormSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";

export const metadata: Metadata = { title: "Editar produto" };

export const instant = false;

type Params = PageProps<"/admin/produtos/[id]">["params"];

export default async function EditProductPage({
  params,
  searchParams,
}: PageProps<"/admin/produtos/[id]">) {
  await requireAdmin();

  return (
    <AdminPage title="Editar produto">
      <Suspense fallback={<ProductFormSkeleton />}>
        <Editor params={params} searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function Editor({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: PageProps<"/admin/produtos/[id]">["searchParams"];
}) {
  const { id } = await params;
  const { copia } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const { products, categories, optionGroups, timeZone } =
    await readPanelProducts();
  const product = products.find((found) => found.id === id);

  if (product?.kind === "combo") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4 p-[min(0.75rem,4vw)]">
        <BackToProducts />
        <p className="text-pretty">
          Combos ainda não são editados nesta tela.
        </p>
      </div>
    );
  }

  // Quem não está na lista é decidido no editor: a página que volta junto da
  // resposta de apagar não pode trocar a tela por "não achamos".
  return (
    <ProductEditor
      key={id}
      product={product ?? null}
      categories={categories}
      optionGroups={optionGroups}
      timeZone={timeZone}
      isCopy={copia !== undefined}
    />
  );
}
