import { createElement, type ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server.edge";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFinanceView, type FinanceQuery } from "@/lib/panel/finance-view";
import type { FinancialSummary } from "@/types/finance";
import type { SalesSummary } from "@/types/sales";
import { Finance } from "./finance";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  unstable_rethrow: () => {},
}));
vi.mock("@/components/admin/dashboard/sales-chart-slot", () => ({
  SalesChartSlot: () => "desenho",
}));

const TODAY = "2026-12-26";

/** O exemplo da arquitetura: 70 − 10 = 60; 60 + 8 − 20 = 48. */
const month: FinancialSummary = {
  completedOrders: 2,
  cancelledOrders: 1,
  grossCents: 7000,
  discountCents: 1000,
  deliveryFeeCents: 800,
  expenseCents: 2000,
  points: [
    {
      at: "2026-12-01",
      orders: 2,
      grossCents: 7000,
      discountCents: 1000,
      deliveryFeeCents: 800,
      expenseCents: 2000,
    },
  ],
  payments: [{ method: "pix", orders: 2, totalCents: 6800 }],
  categories: [{ category: "rent", amountCents: 2000 }],
};
const sales: SalesSummary = {
  orders: 2,
  salesCents: 6000,
  deliveryFeeCents: 800,
  averageTicketCents: 3000,
  step: "day",
  points: [],
  topProducts: [{ name: "X-salada", quantity: 3, salesCents: 6000 }],
};

const readSummary = vi.fn();
const readSales = vi.fn();

beforeEach(() => {
  readSummary.mockReset().mockResolvedValue(month);
  readSales.mockReset().mockResolvedValue(sales);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

/** Espera todos os blocos e devolve o texto como se lê. */
async function render(node: ReactNode) {
  const stream = await renderToReadableStream(node);
  await stream.allReady;
  return (await new Response(stream).text())
    .replaceAll("<!-- -->", "")
    .replaceAll("\u00a0", " ")
    .replaceAll("&amp;", "&");
}
const screen = (query: FinanceQuery) =>
  render(
    createElement(Finance, {
      view: readFinanceView(query, TODAY),
      today: TODAY,
      readSummary,
      readSales,
    }),
  );

test("os oito indicadores e a conta como no papel", async () => {
  const html = await screen({ periodo: "mes" });
  const [figures, math] = html.split("A conta do período");

  for (const [label, value] of [
    ["Faturamento bruto", "R\\$ 70,00"],
    ["Descontos", "R\\$ 10,00"],
    ["Vendas concluídas", ">2<"],
    ["Pedidos cancelados", ">1<"],
    ["Ticket médio", "R\\$ 30,00"],
    ["Taxas de entrega", "R\\$ 8,00"],
    ["Despesas", "R\\$ 20,00"],
    ["Resultado operacional estimado", "R\\$ 48,00"],
  ]) {
    expect(figures).toMatch(new RegExp(`>${label}</p>[^R]*?${value}`));
  }
  expect(math).toMatch(
    /Faturamento bruto[\s\S]*70,00[\s\S]*menos [\s\S]*Descontos[\s\S]*10,00[\s\S]*igual a [\s\S]*Receita de vendas[\s\S]*60,00[\s\S]*mais [\s\S]*Taxas de entrega[\s\S]*8,00[\s\S]*menos [\s\S]*Despesas[\s\S]*20,00[\s\S]*igual a [\s\S]*Resultado operacional estimado[\s\S]*48,00/,
  );
  expect(math).toContain(
    "não inclui impostos nem outros custos que não foram lançados",
  );
  expect(html).not.toMatch(/lucro/i);
});

test("toda contagem de mil para cima tem ponto", async () => {
  const many: FinancialSummary = {
    ...month,
    completedOrders: 5678,
    cancelledOrders: 1234,
    points: [{ ...month.points[0], orders: 5678 }],
    payments: [{ method: "pix", orders: 5678, totalCents: 6800 }],
  };
  readSummary
    .mockResolvedValueOnce(many)
    .mockResolvedValueOnce({ ...many, completedOrders: 9999 });
  readSales.mockResolvedValue({
    ...sales,
    topProducts: [{ name: "X-salada", quantity: 1200, salesCents: 6000 }],
  });
  const html = await screen({ periodo: "mes" });

  expect(html).toContain(">-4.321<");
  // Indicador, comparação, tabela por dia e tabela dos pagamentos.
  expect(html.match(/>5\.678</g)).toHaveLength(4);
  expect(html.match(/>1\.234</g)).toHaveLength(3);
  expect(html).toContain("1.200 vendidos");
  expect(html).toContain(">1.200<");
  expect(html).not.toMatch(/>-?(?:5678|1234|9999|4321|1200)\b/);
});

test("lê o período e o anterior, e diz as datas dos dois", async () => {
  const html = await screen({ periodo: "mes", por: "semana" });

  expect(readSummary.mock.calls).toEqual([
    [{ from: "2026-12-01", to: TODAY, step: "week" }],
    [{ from: "2026-11-01", to: "2026-11-26", step: "month" }],
  ]);
  expect(html).toContain("Atual: 01/12/2026 a 26/12/2026");
  expect(html).toContain("Anterior: 01/11/2026 a 26/11/2026");
  expect(html).toContain("X-salada");
  // O caminho até os relatórios leva o mesmo período.
  expect(html).toContain('href="/admin/financeiro/relatorios?periodo=mes');
});

test("outras datas: o formulário leva o resto do endereço", async () => {
  const html = await screen({
    periodo: "mes",
    por: "semana",
    comparar: "datas",
    comparar_de: "2025-12-01",
    comparar_ate: "2025-12-31",
  });

  expect(html).toContain("Outras datas: 01/12/2025 a 31/12/2025");
  expect(html).toContain("26 dias no atual e 31 dias nas outras datas");
  const form = /<form[\s\S]*?<\/form>/.exec(html)![0];
  expect(form).toMatch(/name="periodo" value="mes"/);
  expect(form).toMatch(/name="por" value="semana"/);
  expect(form).toMatch(/name="comparar" value="datas"/);
  expect(form.match(/name="comparar_de"/g)).toHaveLength(1);
  // Trocar o período não perde a comparação.
  expect(html).toContain("?periodo=ontem&comparar=datas&comparar_de=2025-12-01");
});

test("datas da comparação recusadas: o aviso, e só o período é lido", async () => {
  const html = await screen({
    periodo: "mes",
    comparar: "datas",
    comparar_de: "2025-12-31",
    comparar_ate: "2025-12-01",
  });

  expect(html).toContain("A data de fim vem antes da de início.");
  expect(readSummary).toHaveBeenCalledTimes(1);
  expect(html).toContain("R$ 70,00");
  expect(html).not.toContain("Comparação de períodos");
});

test("período recusado não lê nada", async () => {
  const html = await screen({
    periodo: "personalizado",
    de: "2026-12-10",
    ate: "2026-12-01",
  });

  expect(html).toContain("A data de fim vem antes da de início.");
  expect(readSummary).not.toHaveBeenCalled();
  expect(readSales).not.toHaveBeenCalled();
});

const failure = new Error("Não deu para ler o financeiro (57014).");

test("falha na leitura principal: o aviso, e nenhum número", async () => {
  readSummary.mockRejectedValue(failure);
  const html = await screen({ periodo: "mes" });

  expect(html).toContain("Não deu para ler o financeiro");
  expect(html).not.toContain("R$");
});

test("falha só na comparação, ou só nos produtos: o resto continua", async () => {
  readSummary.mockResolvedValueOnce(month).mockRejectedValueOnce(failure);
  readSales.mockRejectedValue(
    new Error("Não deu para ler as vendas (57014)."),
  );
  const html = await screen({ periodo: "mes" });

  expect(html).toContain("Não deu para ler o período da comparação");
  expect(html).toContain("Não deu para ler os mais vendidos");
  expect(html).toContain("R$ 70,00");
  expect(html).not.toContain("antes era zero");
});

test("mais de 62 dias: sem 'Por dia', e a tela diz por quê", async () => {
  const html = await screen({
    periodo: "personalizado",
    de: "2026-01-01",
    ate: TODAY,
  });

  expect(html).not.toContain("Por dia</");
  expect(html).toContain("períodos de até 62 dias");
  expect(readSummary.mock.calls[0][0]).toMatchObject({ step: "month" });
});
