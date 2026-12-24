import type { Metadata } from "next";
import { Suspense } from "react";
import {
  CategoryList,
  NewCategoryLink,
} from "@/components/admin/categories/category-list";
import { CategoryListSkeleton } from "@/components/admin/categories/category-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPanelCategories } from "@/services/panel-categories";

export const metadata: Metadata = { title: "Categorias" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function CategoriesPage() {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage
      title="Categorias"
      tools={<NewCategoryLink label="Nova categoria" />}
    >
      <Suspense fallback={<CategoryListSkeleton />}>
        <Categories />
      </Suspense>
    </AdminPage>
  );
}

async function Categories() {
  return <CategoryList categories={await readPanelCategories()} />;
}
