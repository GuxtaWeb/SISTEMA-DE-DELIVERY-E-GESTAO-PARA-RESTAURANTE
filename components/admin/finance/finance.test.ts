import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { FinanceSums } from "@/lib/calculations/finance";
import type { FinancialSummary } from "@/types/finance";
import { PeriodComparison } from "./period-comparison";
import { ExpenseCategories, PaymentMethods, TopProducts } from "./rankings";
import { RevenueByStep } from "./revenue-by-step";

const drawn = vi.hoisted(() => ({ props: [] as object[] }));

vi.mock("@/components/admin/dashboard/sales-chart-slot", () => ({
  SalesChartSlot: (props: object) => {
    drawn.props.push(props);
    return "desenho";
  },
}));

/** O texto como se lê, sem as marcas do React nem o espaço fixo do real. */
const render = (node: ReactNode) =>
  renderToString(node).replaceAll("<!-- -->", "").replaceAll("\u00a0", " ");

/** Separa o que o leitor de tela lê na tabela do resto. */
const table = (html: string) => /<table[\s\S]*<\/table>/.exec(html)![0];

const sums: FinanceSums = {
  completedOrders: 2,
  cancelledOrders: 0,
  grossCents: 7000,
  discountCents: 1000,
  deliveryFeeCents: 800,
  expenseCents: 2000,
};
const summary: FinancialSummary = {
  ...sums,
  points: [
    {
      at: "2026-12-21",
      orders: 2,
      grossCents: 7000,
      discountCents: 1000,
      deliveryFeeCents: 800,
      expenseCents: 2000,
    },
  ],
  payments: [],
  categories: [],
};
const nothing: FinanceSums = {
  completedOrders: 0,
  cancelledOrders: 1,
  grossCents: 0,
  discountCents: 0,
  deliveryFeeCents: 0,
  expenseCents: 0,
};

test("por semana: a barra é a receita, e a tabela mostra bruto e descontos", () => {
  drawn.props = [];
  const html = render(createElement(RevenueByStep, { summary, step: "week" }));

  expect(drawn.props[0]).toMatchObject({
    step: "week",
    points: [{ at: "2026-12-21", orders: 2, salesCents: 6000 }],
  });
  expect(table(html)).toMatch(
    /21\/12[\s\S]*R\$ 70,00[\s\S]*R\$ 10,00[\s\S]*R\$ 60,00/,
  );
  expect(table(html)).toContain("<caption");
  expect(table(html)).toContain('scope="row"');
  expect(html).toContain("A semana começa na segunda");
  expect(html).toContain("só somam os dias do período");
});

test("a ressalva acompanha o passo", () => {
  const month = render(
    createElement(RevenueByStep, { summary, step: "month" }),
  );
  const day = render(createElement(RevenueByStep, { summary, step: "day" }));

  expect(month).toContain("só somam os dias do período");
  expect(day).not.toContain("só somam");
});

test("sem venda: a frase, sem gráfico nem tabela", () => {
  const html = render(
    createElement(RevenueByStep, {
      summary: { ...summary, ...nothing },
      step: "day",
    }),
  );

  expect(html).toContain("Nenhuma venda neste período");
  expect(html).not.toContain("desenho");
  expect(html).not.toContain("<table");
});

const range = { from: "2026-12-01", to: "2026-12-26" };
const before = { from: "2026-11-01", to: "2026-11-26" };
const comparison = (current: FinanceSums, previous: FinanceSums) =>
  render(
    createElement(PeriodComparison, {
      current: { range, sums: current },
      previous: { range: before, sums: previous },
    }),
  );

test("os quatro indicadores, com as datas, a diferença e a variação", () => {
  const html = comparison(sums, { ...sums, grossCents: 5000 });

  expect(html).toContain("Atual: 01/12/2026 a 26/12/2026");
  expect(html).toContain("Anterior: 01/11/2026 a 26/11/2026");
  expect(table(html)).toMatch(
    /Receita de vendas[\s\S]*R\$ 60,00[\s\S]*R\$ 40,00[\s\S]*\+R\$ 20,00[\s\S]*\+50%/,
  );
  expect(table(html)).toContain("Taxas de entrega");
  expect(table(html)).toContain("Despesas");
  expect(table(html)).toContain("Resultado operacional estimado");
  expect(html).toContain("receita de vendas + taxas de entrega − despesas");
  expect(html).toMatch(/<ul aria-hidden="true"/);
  expect(html).not.toContain("Resultado negativo");
  expect(html).not.toMatch(/lucro|green|red-/i);
});

test("as colunas: atual primeiro, cada uma na altura do seu valor", () => {
  const html = comparison(sums, { ...sums, grossCents: 5000 });
  const sales = html.split("Receita de vendas")[1].split("Taxas")[0];

  // Maior valor 60: o atual enche a coluna, o anterior (40) vai a dois terços.
  expect(sales).toMatch(
    /bg-primary" style="height:100%[\s\S]*bg-muted-foreground\/70[^"]*" style="height:66\.6/,
  );
});

test("resultado negativo desce do zero e é dito em palavras", () => {
  const html = comparison({ ...sums, expenseCents: 13_600 }, sums);

  expect(html).toContain(
    "Resultado negativo no período atual: faltaram R$ 68,00 para cobrir as despesas.",
  );
  expect(html).not.toContain("no período anterior:");
  // Escala de -68 a 136: o zero fica a dois terços, e a coluna desce dele.
  expect(html).toMatch(
    /rounded-b bg-primary" style="height:33\.3\d*%;top:66\.6/,
  );
  // O zero na mesma altura nos quatro blocos.
  const zeros = html.match(/h-px bg-muted-foreground" style="top:[^"]+/g)!;
  expect(zeros).toHaveLength(4);
  expect(new Set(zeros).size).toBe(1);
});

test("sem base de comparação não há porcentagem", () => {
  const zero = comparison(sums, nothing);
  const negative = comparison(sums, { ...nothing, expenseCents: 100 });

  expect(table(zero)).toContain("antes era zero");
  expect(table(negative)).toContain("antes era negativo");
  // "-100%" é queda de verdade (um cancelado virou nenhum); "100%" não existe.
  expect(zero + negative).not.toMatch(/Infinity|NaN|[^-]100%</);
});

test("a variação aparece sem abrir a tabela, e sem cor de bom ou ruim", () => {
  const html = comparison({ ...sums, expenseCents: 3000 }, sums);
  const drawing = html.split("<details")[0];

  expect(drawing).toMatch(/Despesas[\s\S]*Variação: \+50%/);
  expect(comparison(sums, nothing).split("<details")[0]).toContain(
    "Variação: antes era zero",
  );
});

test("a tabela compara todos os indicadores", () => {
  const html = table(comparison(sums, { ...sums, completedOrders: 1 }));

  expect(html).toMatch(/Faturamento bruto[\s\S]*Descontos/);
  expect(html).toMatch(/Vendas concluídas[\s\S]*>2<[\s\S]*>1<[\s\S]*>\+1<[\s\S]*\+100%/);
  expect(html).toContain("Pedidos cancelados");
  expect(html).toMatch(/Ticket médio[\s\S]*R\$ 30,00[\s\S]*R\$ 60,00[\s\S]*-50%/);
  expect(table(comparison(sums, nothing))).toMatch(
    /Ticket médio[\s\S]*R\$ 30,00[\s\S]*sem venda[\s\S]*falta venda para comparar/,
  );
});

test("avisa quando os períodos têm quantidades de dias diferentes", () => {
  const compared = (from: string, to: string) =>
    render(
      createElement(PeriodComparison, {
        current: { range, sums },
        previous: { range: { from, to }, sums },
      }),
    );

  expect(compared("2026-11-30", "2026-11-30")).toContain(
    "quantidades de dias diferentes: 26 dias no atual e 1 dia no período anterior.",
  );
  expect(compared("2026-11-01", "2026-11-26")).not.toContain("diferentes");
});

test("com datas à escolha, nada é chamado de anterior", () => {
  const html = render(
    createElement(PeriodComparison, {
      current: { range, sums },
      previous: {
        range: { from: "2025-12-01", to: "2025-12-26" },
        sums: { ...sums, expenseCents: 13_600 },
      },
      isChosen: true,
    }),
  );

  expect(html).toContain("Outras datas: 01/12/2025 a 26/12/2025");
  expect(html).toContain("Resultado negativo nas outras datas: faltaram");
  expect(html).not.toMatch(/anterior/i);
});

test("semanas de dois anos trazem o ano", () => {
  const html = render(
    createElement(RevenueByStep, {
      summary: {
        ...summary,
        points: [
          { ...summary.points[0], at: "2026-12-28" },
          { ...summary.points[0], at: "2027-01-04" },
        ],
      },
      step: "week",
    }),
  );

  expect(table(html)).toMatch(/28\/12\/26[\s\S]*04\/01\/27/);
});

test("o nome da tabela é dito uma vez, e sem rolagem ela não para o Tab", () => {
  const html = comparison(sums, sums);

  expect(html).not.toContain('role="region"');
  expect(html).not.toContain("tabindex");
});

test("dois períodos zerados viram frase; só despesa já compara", () => {
  const empty = comparison(nothing, nothing);
  const spent = comparison({ ...nothing, expenseCents: 500 }, nothing);

  expect(empty).toContain("Nenhuma venda nem despesa nos dois períodos");
  expect(empty).toContain("26/12/2026, e 01/11/2026");
  expect(empty).not.toContain("<table");
  expect(spent).toContain("<table");
});

test("produtos: na ordem recebida, o mesmo na barra e na tabela", () => {
  const html = render(
    createElement(TopProducts, {
      salesCents: 10_000,
      products: [
        { name: "Suco", quantity: 9, salesCents: 2500 },
        { name: "Suco", quantity: 2, salesCents: 5000 },
      ],
    }),
  );

  for (const part of [html.split("<details")[0], table(html)]) {
    expect(part).toMatch(/Suco[\s\S]*R\$ 25,00[\s\S]*25%[\s\S]*Suco[\s\S]*50%/);
  }
  expect(html).toContain("ordem de quantidade");
  expect(html).toContain("receita de vendas do período");
  // A maior enche o trilho.
  expect(html).toContain('style="width:50%"');
  expect(html).toContain('style="width:100%"');
  expect(html).toContain("forced-color-adjust-none");
});

test("pagamentos do maior para o menor, sobre o total pago", () => {
  const html = render(
    createElement(PaymentMethods, {
      payments: [
        { method: "cash", orders: 1, totalCents: 1000 },
        { method: "pix", orders: 3, totalCents: 3000 },
      ],
    }),
  );

  expect(table(html)).toMatch(
    /Pix[\s\S]*>3<[\s\S]*75%[\s\S]*Dinheiro[\s\S]*>1<[\s\S]*25%/,
  );
  expect(html.split("<details")[0]).toMatch(
    /Pix[\s\S]*R\$ 30,00[\s\S]*75%[\s\S]*width:100%[\s\S]*Dinheiro[\s\S]*R\$ 10,00[\s\S]*25%[\s\S]*width:33\.3/,
  );
  expect(html).toContain("com a taxa de entrega");
});

test("despesas por valor, sem as zeradas", () => {
  const html = render(
    createElement(ExpenseCategories, {
      categories: [
        { category: "water", amountCents: 100 },
        { category: "rent", amountCents: 300 },
        { category: "staff", amountCents: 0 },
      ],
    }),
  );

  for (const part of [html.split("<details")[0], table(html)]) {
    expect(part).toMatch(/Aluguel[\s\S]*75%[\s\S]*Água[\s\S]*25%/);
  }
  expect(html).not.toContain("Funcionários");
});

test("sem nada para mostrar, cada bloco diz a sua frase", () => {
  const html = render([
    createElement(TopProducts, { key: 1, products: [], salesCents: 0 }),
    createElement(PaymentMethods, { key: 2, payments: [] }),
    createElement(ExpenseCategories, { key: 3, categories: [] }),
  ]);

  expect(html.match(/Nenhuma venda neste período/g)).toHaveLength(2);
  expect(html).toContain("Nenhuma despesa neste período");
  expect(html).not.toContain("<table");
});
