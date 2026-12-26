import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard } from "@/components/admin/dashboard/dashboard";
import { DashboardSkeleton } from "@/components/admin/dashboard/dashboard-skeletons";
import { ReadFailed } from "@/components/admin/dashboard/read-failed";
import { SetupList } from "@/components/admin/dashboard/setup-list";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { localDay } from "@/lib/orders/day";
import { attempt } from "@/lib/panel/dashboard-reads";
import { readPeriod } from "@/lib/panel/period";
import { describeSetup } from "@/lib/panel/setup";
import { requireAdmin } from "@/services/auth";
import { readRecentSales, readSales } from "@/services/panel-sales";
import { getRestaurant } from "@/services/restaurant";
import { readPanelSetup } from "@/services/store-setup";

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
  // Juntos: a lista já chega com os números, sem empurrar o que está na tela.
  const [{ operation }, steps] = await Promise.all([
    getRestaurant(),
    attempt(readPanelSetup(), "o cadastro"),
  ]);
  const { timeZone } = operation;
  const now = new Date();
  const today = localDay(now, timeZone);

  return (
    <Dashboard
      period={readPeriod(query, today)}
      today={today}
      timeZone={timeZone}
      now={now.getTime()}
      setup={
        steps ? (
          <SetupList
            steps={steps}
            text={describeSetup(operation, now)}
            mode={operation.mode}
          />
        ) : (
          <ReadFailed text="Não deu para conferir o que falta no cadastro" />
        )
      }
      readSales={readSales}
      readRecentSales={readRecentSales}
    />
  );
}
