import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { SlideEditor } from "@/components/admin/banner/slide-editor";
import { ProductFormSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";
import { readPanelSlides } from "@/services/panel-slides";

export const metadata: Metadata = { title: "Editar slide" };

export const instant = false;

type Params = PageProps<"/admin/promocoes/banner/[id]">["params"];

export default async function EditSlidePage({
  params,
}: PageProps<"/admin/promocoes/banner/[id]">) {
  await requireAdmin();

  return (
    <AdminPage title="Editar slide">
      <Suspense fallback={<ProductFormSkeleton label="Carregando o slide" />}>
        <Editor params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function Editor({ params }: { params: Params }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [slides, { products, categories }] = await Promise.all([
    readPanelSlides(),
    readPanelProducts(),
  ]);

  // Quem não está na lista é decidido no editor: a página que volta junto da
  // resposta de apagar não pode trocar a tela por "não achamos".
  return (
    <SlideEditor
      key={id}
      slide={slides.find((found) => found.id === id.toLowerCase()) ?? null}
      slides={slides}
      products={products}
      categories={categories}
    />
  );
}
