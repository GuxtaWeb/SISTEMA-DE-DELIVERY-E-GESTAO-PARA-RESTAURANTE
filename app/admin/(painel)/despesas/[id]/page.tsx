import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { ExpenseEditor } from "@/components/admin/expenses/expense-editor";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { localDay } from "@/lib/orders/day";
import {
  expensesHref,
  EXPENSES_PATH,
  readExpenseFilter,
} from "@/lib/panel/expenses";
import { requireAdmin } from "@/services/auth";
import { readExpense } from "@/services/panel-expenses";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = { title: "Editar despesa" };

export const instant = false;

type Props = PageProps<"/admin/despesas/[id]">;

export default async function EditExpensePage({ params, searchParams }: Props) {
  await requireAdmin();

  return (
    <AdminPage title="Editar despesa">
      <Suspense fallback={<FormSkeleton />}>
        <Editor params={params} searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function Editor({
  params,
  searchParams,
}: Pick<Props, "params" | "searchParams">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [query, { operation }, expense] = await Promise.all([
    searchParams,
    getRestaurant(),
    readExpense(id),
  ]);
  const today = localDay(new Date(), operation.timeZone);

  // A que não existe é decidida no editor, como nas regiões.
  return (
    <ExpenseEditor
      key={id}
      expense={expense}
      today={today}
      listHref={expensesHref(EXPENSES_PATH, readExpenseFilter(query, today))}
    />
  );
}
