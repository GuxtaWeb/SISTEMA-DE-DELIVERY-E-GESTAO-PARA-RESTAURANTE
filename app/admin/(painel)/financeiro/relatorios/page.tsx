import type { Metadata } from "next";
import { Suspense } from "react";
import { Reports, ReportsSkeleton } from "@/components/admin/reports/reports";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { localDay } from "@/lib/orders/day";
import { readFinanceView } from "@/lib/panel/finance-view";
import { readReportQuery } from "@/lib/panel/reports";
import { requireAdmin } from "@/services/auth";
import { readExpenses, readExpenseTotal } from "@/services/panel-expenses";
import { readFinancialSummary } from "@/services/panel-finance";
import { readSoldOrders } from "@/services/panel-reports";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = { title: "Relatórios" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

type SearchParams = PageProps<"/admin/financeiro/relatorios">["searchParams"];

export default async function ReportsPage({
  searchParams,
}: PageProps<"/admin/financeiro/relatorios">) {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Relatórios">
      <Suspense fallback={<ReportsSkeleton />}>
        <Report searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function Report({ searchParams }: { searchParams: SearchParams }) {
  const [query, { operation }] = await Promise.all([
    searchParams,
    getRestaurant(),
  ]);
  const { timeZone } = operation;
  const today = localDay(new Date(), timeZone);

  return (
    <Reports
      view={readFinanceView(query, today)}
      {...readReportQuery(query)}
      today={today}
      timeZone={timeZone}
      readSummary={readFinancialSummary}
      readSales={readSoldOrders}
      readExpenseTotal={readExpenseTotal}
      readExpenses={readExpenses}
    />
  );
}
