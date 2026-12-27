import { createElement, type ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server.edge";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFinanceView, type FinanceQuery } from "@/lib/panel/finance-view";
import { readReportQuery } from "@/lib/panel/reports";
import type { FinancialSummary, SoldOrder } from "@/types/finance";
import { Reports } from "./reports";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  unstable_rethrow: () => {},
}));

const TODAY = "2026-12-26";
const summary: FinancialSummary = {
  completedOrders: 120,
  cancelledOrders: 0,
  grossCents: 700_000,
  discountCents: 100_000,
  deliveryFeeCents: 80_000,
  expenseCents: 0,
  points: [],
  payments: [],
  categories: [],
};
const sale: SoldOrder = {
  id: "o1",
  number: 1042,
  completedAt: "2026-12-25T02:59:00+00:00",
  fulfillment: "delivery",
  paymentMethod: "cash",
  paymentStatus: "pending",
  grossCents: 7000,
  discountCents: 1000,
  deliveryFeeCents: 800,
  totalCents: 6800,
};
const expense = {
  id: "e1",
  name: "Aluguel da loja",
  category: "rent" as const,
  amountCents: 2000,
  spentOn: "2026-11-05",
  description: null,
};

const readSummary = vi.fn();
const readSales = vi.fn();
const readExpenseTotal = vi.fn();
const readExpenses = vi.fn();

beforeEach(() => {
  readSummary.mockReset().mockResolvedValue(summary);
  readSales.mockReset().mockResolvedValue({ sales: [sale], count: 120, page: 2 });
  readExpenseTotal.mockReset().mockResolvedValue(2000);
  readExpenses.mockReset().mockResolvedValue({ expenses: [expense], count: 60, page: 1 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

async function render(node: ReactNode) {
  const stream = await renderToReadableStream(node);
  await stream.allReady;
  return (await new Response(stream).text())
    .replaceAll("<!-- -->", "")
    .replaceAll("\u00a0", " ")
    .replaceAll("&amp;", "&");
}
const screen = (query: FinanceQuery & { aba?: string; pagina?: string }) =>
  render(
    createElement(Reports, {
      view: readFinanceView(query, TODAY),
      ...readReportQuery(query),
      today: TODAY,
      timeZone: "America/Sao_Paulo",
      readSummary,
      readSales,
      readExpenseTotal,
      readExpenses,
    }),
  );

test("as vendas: total do banco, linha com tudo e o número leva ao pedido", async () => {
  const html = await screen({ pagina: "2" });

  expect(readSales).toHaveBeenCalledWith({
    from: "2026-12-01",
    to: TODAY,
    timeZone: "America/Sao_Paulo",
    page: 2,
  });
  // A soma é do período, e não da linha que está na página.
  for (const text of ["R$ 6.000,00", "120 vendas", "R$ 800,00", "Página 2 de 3"]) {
    expect(html).toContain(text);
  }
  expect(html).toContain('href="/admin/pedidos?pedido=1042"');
  for (const text of [
    "24/12/2026 23:59",
    "Entrega",
    "Dinheiro, a receber",
    "R$ 70,00",
    "R$ 10,00",
    "R$ 8,00",
    "R$ 68,00",
  ]) {
    expect(html).toContain(text);
  }
  expect(html).toContain('href="/admin/financeiro/relatorios?periodo=mes&pagina=3"');
  expect(readExpenses).not.toHaveBeenCalled();
});

test("as despesas: a mesma lista, com as páginas desta tela", async () => {
  const html = await screen({ periodo: "mes-passado", aba: "despesas" });

  expect(html).toContain("Aluguel da loja");
  expect(html).toContain(
    'href="/admin/financeiro/relatorios?periodo=mes-passado&aba=despesas&pagina=2"',
  );
  // Lá não há "Mês passado": o link leva as datas.
  expect(html).toContain(
    'href="/admin/despesas/e1?periodo=personalizado&de=2026-11-01&ate=2026-11-30"',
  );
  expect(readSales).not.toHaveBeenCalled();
});

test("os três arquivos, e com o que o resumo compara", async () => {
  const html = await screen({});
  for (const file of ["vendas", "despesas", "resumo"]) {
    expect(html).toContain(
      `href="/admin/financeiro/exportar?relatorio=${file}&periodo=mes"`,
    );
  }
  expect(html).toContain("O resumo compara com 01/11/2026 a 26/11/2026.");
});

test("comparação que não serve tira só o resumo, e diz por quê", async () => {
  const html = await screen({ comparar: "datas", comparar_de: "2025-12-01" });
  expect(html).toContain("relatorio=vendas");
  expect(html).not.toContain("relatorio=resumo");
  expect(html).toContain("Escolha a data de início e a de fim.");
});

test("sem venda, a lista diz isso", async () => {
  readSales.mockResolvedValue({ sales: [], count: 0, page: 1 });
  expect(await screen({})).toContain("Nenhuma venda concluída neste período.");
});

test("uma leitura que falha não leva a outra", async () => {
  readSummary.mockRejectedValue(new Error("Não deu para ler o financeiro (57014)."));
  let html = await screen({});
  expect(html).toContain("Não deu para somar as vendas");
  expect(html).toContain("Pedido 1042");

  readSummary.mockResolvedValue(summary);
  readSales.mockRejectedValue(new Error("Não deu para ler as vendas (57014)."));
  html = await screen({});
  expect(html).toContain("Não deu para ler a lista de vendas");
  expect(html).toContain("R$ 6.000,00");
  expect(html).not.toContain("Nenhuma venda");
});

test("período recusado não lê nada nem oferece arquivo", async () => {
  const html = await screen({ periodo: "personalizado", de: "2026-12-10", ate: "2026-12-01" });
  expect(html).toContain("A data de fim vem antes da de início.");
  expect(html).not.toContain("exportar");
  expect(readSummary).not.toHaveBeenCalled();
  expect(readSales).not.toHaveBeenCalled();
});
