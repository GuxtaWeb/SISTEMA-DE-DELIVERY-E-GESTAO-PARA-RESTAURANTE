"use client";

import { useState } from "react";
import { DashboardFrame } from "@/components/admin/dashboard/dashboard-skeletons";
import { PeriodComparison } from "@/components/admin/finance/period-comparison";
import {
  ExpenseCategories,
  PaymentMethods,
  TopProducts,
} from "@/components/admin/finance/rankings";
import { RevenueByStep } from "@/components/admin/finance/revenue-by-step";
import { AdminPage } from "@/components/admin/shell/admin-page";
import type { FinanceStep } from "@/types/finance";
import {
  FINANCE_CASES,
  financeExample,
  type FinanceCase,
} from "./finance-data";

const STEPS = { day: "Por dia", week: "Por semana", month: "Por mês" };
const select =
  "h-11 w-full min-w-0 rounded-md border border-input bg-card px-2 text-foreground";

export function FinanceExample() {
  const [step, setStep] = useState<FinanceStep>("day");
  const [kind, setKind] = useState<FinanceCase>("normal");
  const { current, previous, summary, salesCents, topProducts } =
    financeExample(kind, step);

  return (
    <AdminPage title="Financeiro">
      <DashboardFrame>
        <p className="font-semibold">
          Dados de exemplo: nenhum número aqui é do restaurante.
        </p>
        <div className="flex flex-wrap gap-2">
          <label className="min-w-0 flex-[1_1_10rem] text-sm">
            Gráfico
            <select
              value={step}
              onChange={(event) => setStep(event.target.value as FinanceStep)}
              className={select}
            >
              {Object.entries(STEPS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 flex-[1_1_10rem] text-sm">
            Caso
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value as FinanceCase)}
              className={select}
            >
              {Object.entries(FINANCE_CASES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <PeriodComparison current={current} previous={previous} />
        <RevenueByStep summary={summary} step={step} />
        <TopProducts products={topProducts} salesCents={salesCents} />
        <PaymentMethods payments={summary.payments} />
        <ExpenseCategories categories={summary.categories} />
      </DashboardFrame>
    </AdminPage>
  );
}
