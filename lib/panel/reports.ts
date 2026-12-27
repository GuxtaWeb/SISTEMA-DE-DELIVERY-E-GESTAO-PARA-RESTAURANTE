import { countText } from "@/lib/utils/count";
import { FINANCE_PATH, periodKeep, type FinanceView } from "./finance-view";
import { text, type Param, type Period } from "./period";

/* O que o endereço de /admin/financeiro/relatorios pede, e os links dela. */

export const REPORTS_PATH = `${FINANCE_PATH}/relatorios`;
export const EXPORT_PATH = `${FINANCE_PATH}/exportar`;
export const SALES_PER_PAGE = 50;
const PAGE_MAX = 100_000;

export const reportFiles = ["vendas", "despesas", "resumo"] as const;
export type ReportFile = (typeof reportFiles)[number];

export type ReportTab = "vendas" | "despesas";

const tabs: { key: ReportTab; label: string }[] = [
  { key: "vendas", label: "Vendas" },
  { key: "despesas", label: "Despesas" },
];

/** O que for estranho é a aba de vendas, na primeira página. */
export function readReportQuery(query: { aba?: Param; pagina?: Param }): {
  tab: ReportTab;
  page: number;
} {
  const asked = text(query.pagina);
  const page = /^\d{1,6}$/.test(asked) ? Number(asked) : 1;
  return {
    tab: text(query.aba) === "despesas" ? "despesas" : "vendas",
    page: Math.min(Math.max(page, 1), PAGE_MAX),
  };
}

const tabParams = (tab: ReportTab): Record<string, string> =>
  tab === "vendas" ? {} : { aba: tab };

const href = (path: string, params: Record<string, string>) =>
  `${path}?${new URLSearchParams(params)}`;

export const reportsHref = (
  { params }: Pick<FinanceView, "params">,
  tab: ReportTab = "vendas",
  page = 1,
) =>
  href(REPORTS_PATH, {
    ...params,
    ...tabParams(tab),
    ...(page > 1 && { pagina: String(page) }),
  });

export const exportHref = (
  { params }: Pick<FinanceView, "params">,
  file: ReportFile,
) => href(EXPORT_PATH, { relatorio: file, ...params });

/** De volta ao financeiro, com o mesmo período e a mesma comparação. */
export const financeBackHref = ({ params }: Pick<FinanceView, "params">) =>
  href(FINANCE_PATH, params);

/** O que trocar de período não apaga. A página, sim: ela é de outra lista. */
export const reportsKeep = (view: FinanceView, tab: ReportTab) => ({
  ...periodKeep(view),
  ...tabParams(tab),
});

export const tabOptions = (view: FinanceView, current: ReportTab) =>
  tabs.map(({ key, label }) => ({
    label,
    href: reportsHref(view, key),
    isCurrent: key === current,
  }));

/** /admin/despesas não tem "Mês passado": lá, ele vira as duas datas. */
export const expensePeriod = (period: Period): Period =>
  period.key === "mes-passado" ? { ...period, key: "personalizado" } : period;

export const salePageCount = (count: number) =>
  Math.max(1, Math.ceil(count / SALES_PER_PAGE));

export const saleCountText = (count: number) =>
  count === 1 ? "1 venda" : `${countText(count)} vendas`;
