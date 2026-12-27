import { Suspense } from "react";
import { DashboardFrame } from "@/components/admin/dashboard/dashboard-skeletons";
import { PeriodPicker } from "@/components/admin/dashboard/period-picker";
import { ExpenseResults } from "@/components/admin/expenses/expense-results";
import { ExpenseResultsSkeleton } from "@/components/admin/expenses/expense-skeletons";
import { OptionLinks } from "@/components/admin/finance/option-links";
import type { FinanceView } from "@/lib/panel/finance-view";
import { financePeriodOptions, periodTitle } from "@/lib/panel/period";
import {
  expensePeriod,
  reportsHref,
  reportsKeep,
  REPORTS_PATH,
  tabOptions,
  type ReportTab,
} from "@/lib/panel/reports";
import { Downloads } from "./downloads";
import { SaleResults, SaleResultsSkeleton } from "./sale-results";

type SaleReads = Parameters<typeof SaleResults>[0];
type ExpenseReads = Parameters<typeof ExpenseResults>[0];

export function Reports({
  view,
  tab,
  page,
  today,
  timeZone,
  readSummary,
  readSales,
  readExpenseTotal,
  readExpenses,
}: {
  view: FinanceView;
  tab: ReportTab;
  page: number;
  today: string;
  timeZone: string;
  readSummary: SaleReads["readSummary"];
  readSales: SaleReads["readPage"];
  readExpenseTotal: ExpenseReads["readTotal"];
  readExpenses: ExpenseReads["readPage"];
}) {
  const { period } = view;
  const pageHref = (other: number) => reportsHref(view, tab, other);

  return (
    <DashboardFrame>
      <PeriodPicker
        period={period}
        today={today}
        path={REPORTS_PATH}
        options={financePeriodOptions}
        keep={reportsKeep(view, tab)}
        submitLabel="Ver período"
      />
      {!period.error && (
        <>
          <h2 className="text-lg font-semibold">{periodTitle(period)}</h2>
          <Downloads view={view} />
          <OptionLinks label="Relatório" options={tabOptions(view, tab)} />
          {/*
           * O esqueleto volta quando o período ou a aba muda, mas não quando a
           * página muda: é a lista, que continua montada, quem leva ao começo.
           */}
          <Suspense
            key={`${tab} ${period.from} ${period.to}`}
            fallback={
              tab === "vendas" ? (
                <SaleResultsSkeleton />
              ) : (
                <ExpenseResultsSkeleton />
              )
            }
          >
            {tab === "vendas" ? (
              <SaleResults
                period={period}
                page={page}
                timeZone={timeZone}
                readSummary={readSummary}
                readPage={readSales}
                pageHref={pageHref}
              />
            ) : (
              <ExpenseResults
                filter={{ period: expensePeriod(period), category: null, page }}
                readTotal={readExpenseTotal}
                readPage={readExpenses}
                pageHref={pageHref}
              />
            )}
          </Suspense>
        </>
      )}
    </DashboardFrame>
  );
}

export function ReportsSkeleton() {
  return (
    <DashboardFrame>
      <div aria-hidden="true" className="h-24 rounded-lg bg-muted" />
      <div aria-hidden="true" className="h-40 rounded-lg bg-muted" />
      <SaleResultsSkeleton />
    </DashboardFrame>
  );
}
