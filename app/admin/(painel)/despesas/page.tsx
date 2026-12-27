import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardFrame } from "@/components/admin/dashboard/dashboard-skeletons";
import { ExpenseFilters } from "@/components/admin/expenses/expense-filters";
import { NewExpenseLink } from "@/components/admin/expenses/expense-list";
import { ExpenseResults } from "@/components/admin/expenses/expense-results";
import {
  ExpenseResultsSkeleton,
  ExpensesSkeleton,
} from "@/components/admin/expenses/expense-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { localDay } from "@/lib/orders/day";
import { readExpenseFilter } from "@/lib/panel/expenses";
import { periodTitle } from "@/lib/panel/period";
import { requireAdmin } from "@/services/auth";
import { readExpenses, readExpenseTotal } from "@/services/panel-expenses";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = { title: "Despesas" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

type SearchParams = PageProps<"/admin/despesas">["searchParams"];

export default async function ExpensesPage({
  searchParams,
}: PageProps<"/admin/despesas">) {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Despesas" tools={<NewExpenseLink label="Nova despesa" />}>
      <DashboardFrame>
        <Suspense fallback={<ExpensesSkeleton />}>
          <Expenses searchParams={searchParams} />
        </Suspense>
      </DashboardFrame>
    </AdminPage>
  );
}

async function Expenses({ searchParams }: { searchParams: SearchParams }) {
  const [query, { operation }] = await Promise.all([
    searchParams,
    getRestaurant(),
  ]);
  const today = localDay(new Date(), operation.timeZone);
  const filter = readExpenseFilter(query, today);
  const { period, category } = filter;

  return (
    <>
      <ExpenseFilters filter={filter} today={today} />
      {!period.error && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{periodTitle(period)}</h2>
          {/*
           * O esqueleto volta quando o filtro muda, mas não quando a página
           * muda: é a lista, que continua montada, quem leva ao começo dela.
           */}
          <Suspense
            key={`${period.from} ${period.to} ${category}`}
            fallback={<ExpenseResultsSkeleton />}
          >
            <ExpenseResults
              filter={filter}
              readTotal={readExpenseTotal}
              readPage={readExpenses}
            />
          </Suspense>
        </section>
      )}
    </>
  );
}
