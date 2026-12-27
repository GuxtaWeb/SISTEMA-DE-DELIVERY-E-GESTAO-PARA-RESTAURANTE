import type { Metadata } from "next";
import { Suspense } from "react";
import { Finance, FinanceSkeleton } from "@/components/admin/finance/finance";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { localDay } from "@/lib/orders/day";
import { readFinanceView } from "@/lib/panel/finance-view";
import { requireAdmin } from "@/services/auth";
import { readFinancialSummary } from "@/services/panel-finance";
import { readSales } from "@/services/panel-sales";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = { title: "Financeiro" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

type SearchParams = PageProps<"/admin/financeiro">["searchParams"];

export default async function FinancePage({
  searchParams,
}: PageProps<"/admin/financeiro">) {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Financeiro">
      <Suspense fallback={<FinanceSkeleton />}>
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
  const today = localDay(new Date(), operation.timeZone);

  return (
    <Finance
      view={readFinanceView(query, today)}
      today={today}
      readSummary={readFinancialSummary}
      readSales={readSales}
    />
  );
}
