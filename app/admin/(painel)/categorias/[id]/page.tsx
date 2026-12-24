import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { CategoryEditor } from "@/components/admin/categories/category-editor";
import { CategoryFormSkeleton } from "@/components/admin/categories/category-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelCategories } from "@/services/panel-categories";

export const metadata: Metadata = { title: "Editar categoria" };

export const instant = false;

type Params = PageProps<"/admin/categorias/[id]">["params"];

export default async function EditCategoryPage({
  params,
}: PageProps<"/admin/categorias/[id]">) {
  await requireAdmin();

  return (
    <AdminPage title="Editar categoria">
      <Suspense fallback={<CategoryFormSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function Editor({ params }: { params: Params }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const categories = await readPanelCategories();
  const category = categories.find((found) => found.id === id);

  // Quem não está na lista é decidido no editor: a página que volta junto da
  // resposta de apagar não pode trocar a tela por "não achamos".
  return <CategoryEditor key={id} category={category ?? null} />;
}
