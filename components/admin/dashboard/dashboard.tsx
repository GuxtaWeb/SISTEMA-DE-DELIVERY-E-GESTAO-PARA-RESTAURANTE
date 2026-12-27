import { Suspense, type ReactNode } from "react";
import { attempt, createSalesReader } from "@/lib/panel/dashboard-reads";
import { periodTitle, type Period } from "@/lib/panel/period";
import type { RecentSale, SalesSummary } from "@/types/sales";
import { BlockSkeleton, DashboardFrame } from "./dashboard-skeletons";
import { FigureCard, gridStyle } from "./figure-card";
import { MoneyValue } from "./money-value";
import { PendingCard } from "./pending-card";
import { PeriodNumbers } from "./period-numbers";
import { PeriodPicker } from "./period-picker";
import { ReadFailed } from "./read-failed";
import { RecentList } from "./recent-list";
import { SalesChartSlot } from "./sales-chart-slot";

type ReadSales = (period: {
  from: string;
  to: string;
}) => Promise<SalesSummary>;

export function Dashboard({
  period,
  today,
  timeZone,
  now,
  setup,
  readSales,
  readRecentSales,
}: {
  period: Period;
  today: string;
  timeZone: string;
  now: number;
  /** O que falta para abrir a loja, enquanto falta. */
  setup?: ReactNode;
  readSales: ReadSales;
  readRecentSales: () => Promise<RecentSale[]>;
}) {
  const sales = createSalesReader(readSales);
  const { from, to, error } = period;

  return (
    <DashboardFrame>
      {setup}
      <ul aria-label="Agora" className={gridStyle}>
        <FigureCard label="Receita de vendas de hoje">
          <Suspense fallback={<BlockSkeleton className="h-8" />}>
            <Revenue reading={sales(today, today)} />
          </Suspense>
        </FigureCard>
        <FigureCard label="Receita de vendas do mês">
          <Suspense fallback={<BlockSkeleton className="h-8" />}>
            <Revenue reading={sales(`${today.slice(0, 8)}01`, today)} />
          </Suspense>
        </FigureCard>
        <PendingCard />
      </ul>

      <PeriodPicker period={period} today={today} />

      {!error && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{periodTitle(period)}</h2>
          {/* A chave faz o esqueleto voltar quando o período muda. */}
          <Suspense
            key={`${from} ${to}`}
            fallback={<BlockSkeleton className="h-64" />}
          >
            <PeriodBlock reading={sales(from, to)} />
          </Suspense>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Vendas recentes</h2>
        <Suspense fallback={<BlockSkeleton className="h-40" />}>
          <Recent
            reading={readRecentSales()}
            timeZone={timeZone}
            now={now}
          />
        </Suspense>
      </section>
    </DashboardFrame>
  );
}

async function Revenue({ reading }: { reading: Promise<SalesSummary> }) {
  const summary = await attempt(reading);
  return <MoneyValue cents={summary && summary.salesCents} />;
}

async function PeriodBlock({ reading }: { reading: Promise<SalesSummary> }) {
  const summary = await attempt(reading);
  if (!summary) return <ReadFailed />;

  const { points, step } = summary;
  return (
    <PeriodNumbers
      summary={summary}
      chart={<SalesChartSlot points={points} step={step} />}
    />
  );
}

async function Recent({
  reading,
  ...props
}: {
  reading: Promise<RecentSale[]>;
  timeZone: string;
  now: number;
}) {
  const sales = await attempt(reading);
  return sales ? <RecentList sales={sales} {...props} /> : <ReadFailed />;
}
