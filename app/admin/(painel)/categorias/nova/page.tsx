import type { Metadata } from "next";
import { CategoryEditor } from "@/components/admin/categories/category-editor";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";

export const metadata: Metadata = { title: "Nova categoria" };

export const instant = false;

export default async function NewCategoryPage() {
  await requireAdmin();

  return (
    <AdminPage title="Nova categoria">
      <CategoryEditor />
    </AdminPage>
  );
}
