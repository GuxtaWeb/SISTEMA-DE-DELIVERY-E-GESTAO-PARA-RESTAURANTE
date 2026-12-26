import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard } from "@/components/admin/dashboard/dashboard";
import { DashboardSkeleton } from "@/components/admin/dashboard/dashboard-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { localDay } from "@/lib/orders/day";
import { readPeriod } from "@/lib/panel/period";
import { requireAdmin } from "@/services/auth";
import { readRecentSales, readSales } from "@/services/panel-sales";
import { getRestaurant } from "@/services/restaurant";

export const metadata: Metadata = { title: "Início" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

type SearchParams = PageProps<"/admin/dashboard">["searchParams"];

export default async function DashboardPage({
  searchParams,
}: PageProps<"/admin/dashboard">) {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Início">
      <Suspense fallback={<DashboardSkeleton />}>
        <Home searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function Home({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const { timeZone } = (await getRestaurant()).operation;
  const now = new Date();
  const today = localDay(now, timeZone);

  return (
    <Dashboard
      period={readPeriod(query, today)}
      today={today}
      timeZone={timeZone}
      now={now.getTime()}
      readSales={readSales}
      readRecentSales={readRecentSales}
    />
  );
}
