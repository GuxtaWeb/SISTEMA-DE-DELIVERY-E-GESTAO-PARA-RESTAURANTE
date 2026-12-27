import { FileText } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import {
  BlockSkeleton,
  DashboardFrame,
} from "@/components/admin/dashboard/dashboard-skeletons";
import { PeriodPicker } from "@/components/admin/dashboard/period-picker";
import { ReadFailed } from "@/components/admin/dashboard/read-failed";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import {
  financeReport,
  type DayRange,
  type FinanceSums,
} from "@/lib/calculations/finance";
import { attempt } from "@/lib/panel/dashboard-reads";
import {
  chartOptions,
  FINANCE_PATH,
  MAX_DAILY,
  periodKeep,
  type FinanceView,
} from "@/lib/panel/finance-view";
import { financePeriodOptions, periodTitle } from "@/lib/panel/period";
import { reportsHref } from "@/lib/panel/reports";
import type { FinanceStep, FinancialSummary } from "@/types/finance";
import type { SalesSummary } from "@/types/sales";
import { ComparisonPicker } from "./comparison-picker";
import { FinanceFigures, FinanceMath } from "./finance-figures";
import { OptionLinks } from "./option-links";
import { PeriodComparison } from "./period-comparison";
import { ExpenseCategories, PaymentMethods, TopProducts } from "./rankings";
import { RevenueByStep } from "./revenue-by-step";

type ReadSummary = (
  period: DayRange & { step: FinanceStep },
) => Promise<FinancialSummary>;
type ReadSales = (period: DayRange) => Promise<SalesSummary>;

const LOADING = "Carregando o financeiro";

export function Finance({
  view,
  today,
  readSummary,
  readSales,
}: {
  view: FinanceView;
  today: string;
  readSummary: ReadSummary;
  readSales: ReadSales;
}) {
  const { period } = view;

  return (
    <DashboardFrame>
      <PeriodPicker
        period={period}
        today={today}
        path={FINANCE_PATH}
        options={financePeriodOptions}
        keep={periodKeep(view)}
        submitLabel="Ver período"
      />
      {!period.error && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{periodTitle(period)}</h2>
            <Link
              href={reportsHref(view)}
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: wrap.button,
              })}
            >
              <FileText strokeWidth={1.75} aria-hidden="true" />
              Relatórios e arquivos
            </Link>
          </div>
          {/* A chave faz o esqueleto voltar quando o período muda. */}
          <Suspense
            key={`${period.from} ${period.to}`}
            fallback={<ReportSkeleton />}
          >
            <Report
              view={view}
              today={today}
              readSummary={readSummary}
              readSales={readSales}
            />
          </Suspense>
        </>
      )}
    </DashboardFrame>
  );
}

async function Report({
  view,
  today,
  readSummary,
  readSales,
}: {
  view: FinanceView;
  today: string;
  readSummary: ReadSummary;
  readSales: ReadSales;
}) {
  const { comparison, step, hasDaily } = view;
  const { from, to } = view.period;
  // As três leituras partem juntas: nenhuma espera a outra.
  const reading = attempt(readSummary({ from, to, step }), "o financeiro");
  const selling = attempt(readSales({ from, to }));
  const comparing =
    comparison && !comparison.error
      ? attempt(
          // Da comparação só servem os totais: mês é o passo mais curto.
          readSummary({
            from: comparison.from,
            to: comparison.to,
            step: "month",
          }),
          "o financeiro",
        )
      : null;

  const summary = await reading;
  if (!summary) return <ReadFailed text="Não deu para ler o financeiro" />;
  const report = financeReport(summary);

  return (
    <>
      <FinanceFigures report={report} />
      <FinanceMath report={report} />

      {comparison && (
        <section aria-label="Comparação" className="flex flex-col gap-3">
          <ComparisonPicker
            comparison={comparison}
            view={view}
            today={today}
          />
          {comparing && (
            <Suspense
              key={`${comparison.from} ${comparison.to}`}
              fallback={<BlockSkeleton className="h-96" text={LOADING} />}
            >
              <Compared
                range={{ from, to }}
                sums={summary}
                comparison={comparison}
                reading={comparing}
              />
            </Suspense>
          )}
        </section>
      )}

      <RevenueByStep
        summary={summary}
        step={step}
        controls={
          <>
            <OptionLinks label="Barras do gráfico" options={chartOptions(view)} />
            {!hasDaily && (
              <p className="text-sm text-muted-foreground">
                O gráfico por dia aparece em períodos de até {MAX_DAILY} dias.
              </p>
            )}
          </>
        }
      />
      <Suspense
        fallback={<BlockSkeleton className="h-64" text={LOADING} />}
      >
        <Sold reading={selling} />
      </Suspense>
      <PaymentMethods payments={summary.payments} />
      <ExpenseCategories categories={summary.categories} />
    </>
  );
}

async function Compared({
  range,
  sums,
  comparison: { from, to, isChosen },
  reading,
}: {
  range: DayRange;
  sums: FinanceSums;
  comparison: DayRange & { isChosen: boolean };
  reading: Promise<FinancialSummary | null>;
}) {
  const other = await reading;
  if (!other) {
    return <ReadFailed text="Não deu para ler o período da comparação" />;
  }
  return (
    <PeriodComparison
      current={{ range, sums }}
      previous={{ range: { from, to }, sums: other }}
      isChosen={isChosen}
    />
  );
}

async function Sold({ reading }: { reading: Promise<SalesSummary | null> }) {
  const sales = await reading;
  return sales ? (
    <TopProducts products={sales.topProducts} salesCents={sales.salesCents} />
  ) : (
    <ReadFailed text="Não deu para ler os mais vendidos" />
  );
}

function ReportSkeleton() {
  return (
    <>
      <BlockSkeleton className="h-64" text={LOADING} />
      <div aria-hidden="true" className="h-64 rounded-lg bg-muted" />
    </>
  );
}

export function FinanceSkeleton() {
  return (
    <DashboardFrame>
      <div aria-hidden="true" className="h-24 rounded-lg bg-muted" />
      <ReportSkeleton />
    </DashboardFrame>
  );
}
