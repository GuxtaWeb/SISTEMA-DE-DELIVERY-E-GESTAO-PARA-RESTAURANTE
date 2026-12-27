import {
  countDays,
  previousDays,
  previousMonth,
  type DayRange,
} from "@/lib/calculations/finance";
import { nextDay } from "@/lib/orders/day";
import type { FinanceStep } from "@/types/finance";
import {
  financePeriodOptions,
  readPeriod,
  refusal,
  text,
  type Param,
  type Period,
} from "./period";

/* O que o endereço de /admin/financeiro pede. */

export const FINANCE_PATH = "/admin/financeiro";

export const stepOptions = [
  { key: "dia", label: "Por dia", step: "day" },
  { key: "semana", label: "Por semana", step: "week" },
  { key: "mes", label: "Por mês", step: "month" },
] as const;

/** Mais barras do que isto não cabem no celular. */
export const MAX_DAILY = 62;

export type FinanceQuery = Partial<
  Record<
    "periodo" | "de" | "ate" | "comparar" | "comparar_de" | "comparar_ate" | "por",
    Param
  >
>;

export type FinanceComparison = DayRange & {
  /** As datas são à escolha, e não o período anterior. */
  isChosen: boolean;
  /** O motivo da recusa, pronto para a tela. */
  error?: string;
};

export type FinanceView = {
  period: Period;
  /** Null enquanto o período não serve: não há com o que comparar. */
  comparison: FinanceComparison | null;
  step: FinanceStep;
  hasDaily: boolean;
  /** O que foi pedido, para os links e formulários não perderem o resto. */
  params: Record<string, string>;
};

/** "Este mês" compara os mesmos dias; mês completo, o mês anterior completo. */
function previousRange({ key, from, to }: Period): DayRange {
  const isWholeMonth =
    from.endsWith("-01") &&
    from.slice(0, 7) === to.slice(0, 7) &&
    nextDay(to).endsWith("-01");
  return key === "mes" || isWholeMonth
    ? previousMonth({ from, to })
    : previousDays({ from, to });
}

function readComparison(
  query: FinanceQuery,
  period: Period,
  today: string,
): FinanceComparison | null {
  if (period.error) return null;

  const previous = previousRange(period);
  if (text(query.comparar) !== "datas") return { ...previous, isChosen: false };

  const from = text(query.comparar_de);
  const to = text(query.comparar_ate);
  // Quem acabou de abrir os campos parte do período anterior.
  if (!from && !to) return { ...previous, isChosen: true };

  const error = refusal(from, to, today);
  return { from, to, isChosen: true, ...(error && { error }) };
}

/** Sem período no endereço, vale este mês. */
export function readFinanceView(
  query: FinanceQuery,
  today: string,
): FinanceView {
  const isKnown = financePeriodOptions.some(
    ({ key }) => key === text(query.periodo),
  );
  const period = readPeriod(
    isKnown ? query : { periodo: "mes" },
    today,
    financePeriodOptions,
  );
  const comparison = readComparison(query, period, today);

  const hasDaily = !period.error && countDays(period) <= MAX_DAILY;
  const asked = stepOptions.find(({ key }) => key === text(query.por));
  const step =
    asked && (asked.step !== "day" || hasDaily)
      ? asked.step
      : hasDaily
        ? "day"
        : "month";

  const params: Record<string, string> = { periodo: period.key };
  if (period.key === "personalizado") {
    if (period.from) params.de = period.from;
    if (period.to) params.ate = period.to;
  }
  if (text(query.comparar) === "datas") {
    params.comparar = "datas";
    const from = text(query.comparar_de);
    const to = text(query.comparar_ate);
    if (from) params.comparar_de = from;
    if (to) params.comparar_ate = to;
  }
  if (asked) params.por = asked.key;

  return { period, comparison, step, hasDaily, params };
}

const financeHref = (params: Record<string, string>) =>
  `${FINANCE_PATH}?${new URLSearchParams(params)}`;

type Option = { label: string; href: string; isCurrent: boolean };

/** O que trocar de período não apaga: a comparação e o passo do gráfico. */
export function periodKeep({ params }: FinanceView): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([name]) => !["periodo", "de", "ate"].includes(name),
    ),
  );
}

export function comparisonOptions({
  params,
  comparison,
}: FinanceView): Option[] {
  const rest = Object.fromEntries(
    Object.entries(params).filter(([name]) => !name.startsWith("comparar")),
  );
  const isChosen = comparison?.isChosen ?? false;

  return [
    {
      label: "Período anterior",
      href: financeHref(rest),
      isCurrent: !isChosen,
    },
    {
      label: "Outras datas",
      href: financeHref(isChosen ? params : { ...rest, comparar: "datas" }),
      isCurrent: isChosen,
    },
  ];
}

export const chartOptions = ({ params, step, hasDaily }: FinanceView) =>
  stepOptions
    .filter((option) => option.step !== "day" || hasDaily)
    .map((option): Option => ({
      label: option.label,
      href: financeHref({ ...params, por: option.key }),
      isCurrent: option.step === step,
    }));
