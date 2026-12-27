import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpenseEditor } from "@/components/admin/expenses/expense-editor";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { localDay } from "@/lib/orders/day";
import { requireAdmin } from "@/services/auth";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = { title: "Nova despesa" };

export const instant = false;

export default async function NewExpensePage() {
  await requireAdmin();

  return (
    <AdminPage title="Nova despesa">
      <Suspense fallback={<FormSkeleton />}>
        <Editor />
      </Suspense>
    </AdminPage>
  );
}

async function Editor() {
  const { operation } = await getRestaurant();
  return <ExpenseEditor today={localDay(new Date(), operation.timeZone)} />;
}
