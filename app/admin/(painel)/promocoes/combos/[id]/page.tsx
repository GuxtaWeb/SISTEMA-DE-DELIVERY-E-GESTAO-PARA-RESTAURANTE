import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { ComboEditor } from "@/components/admin/combos/combo-editor";
import { ProductFormSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";

export const metadata: Metadata = { title: "Editar combo" };

export const instant = false;

type Params = PageProps<"/admin/promocoes/combos/[id]">["params"];

export default async function EditComboPage({
  params,
}: PageProps<"/admin/promocoes/combos/[id]">) {
  await requireAdmin();

  return (
    <AdminPage title="Editar combo">
      <Suspense
        fallback={<ProductFormSkeleton label="Carregando o combo" />}
      >
        <Editor params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function Editor({ params }: { params: Params }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { products, categories, timeZone } = await readPanelProducts();
  const combo = products.find((found) => found.id === id);
  if (combo?.kind === "simple") notFound();

  // Quem não está na lista é decidido no editor: a página que volta junto da
  // resposta de apagar não pode trocar a tela por "não achamos".
  return (
    <ComboEditor
      key={id}
      combo={combo ?? null}
      products={products}
      categories={categories}
      timeZone={timeZone}
    />
  );
}
