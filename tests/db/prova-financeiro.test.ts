// Um mês somado à mão contra o que o painel mostra: a tela, os gráficos, as
// tabelas e os três arquivos. O exemplo e as contas estão em prova-mes.ts.
import type { ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server.edge";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { GET } from "@/app/admin/(painel)/financeiro/exportar/route";
import FinancePage from "@/app/admin/(painel)/financeiro/page";
import ReportsPage from "@/app/admin/(painel)/financeiro/relatorios/page";
import { chartData, type ChartStep } from "@/lib/panel/dashboard-text";
import { readFinancialSummary } from "@/services/panel-finance";
import { createAccount, deleteAccounts, sql } from "./local-supabase";
import * as expected from "./prova-mes";

const { MARK } = expected;
type Chart = { points: Parameters<typeof chartData>[0]; step: ChartStep };
const session = vi.hoisted(() => ({
  client: null as unknown,
  charts: [] as unknown[],
}));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: session.client }),
}));
vi.mock("next/server", async (original) => ({
  ...(await original<object>()),
  connection: async () => {},
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ refresh: () => {} }),
}));
vi.mock("@/services/restaurant", () => ({
  getRestaurant: async () => ({ operation: { timeZone: "America/Sao_Paulo" } }),
}));
// O desenho só existe no navegador: aqui vale o que é entregue a ele.
vi.mock("@/components/admin/dashboard/sales-chart-slot", () => ({
  SalesChartSlot: (props: unknown) => {
    session.charts.push(props);
    return null;
  },
}));

type Client = Awaited<ReturnType<typeof createAccount>>;
let admin: Client;

beforeAll(async () => {
  // As contas foram feitas para este fuso.
  expect(sql("select time_zone from public.restaurant_settings;")).toBe("America/Sao_Paulo");
  sql(`${expected.cleanSql} ${expected.seedSql}`);
  admin = await createAccount("admin");
  session.client = admin;
});
beforeEach(() => {
  session.charts = [];
});
afterAll(async () => {
  try {
    sql(expected.cleanSql);
    expect(sql(expected.countSql)).toBe("0");
  } finally {
    await deleteAccounts();
  }
});

const NOVEMBER = { de: "2007-11-01", ate: "2007-11-30" };
type Query = Record<string, string>;
type Page = (props: never) => Promise<ReactNode>;

/** A página inteira, com a conferência de quem é e as leituras de verdade. */
async function open(page: unknown, query: Query) {
  const props = {
    params: Promise.resolve({}),
    searchParams: Promise.resolve({ periodo: "personalizado", ...query }),
  };
  const stream = await renderToReadableStream(await (page as Page)(props as never));
  await stream.allReady;
  return (await new Response(stream).text())
    .replaceAll("<!-- -->", "")
    .replaceAll("\u00a0", " ")
    .replaceAll("&amp;", "&");
}
const finance = (query: Query) => open(FinancePage, query);

const round = (percent: string) => Math.round(Number(percent) * 10) / 10;
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const all = (html: string, pattern: RegExp) => [...html.matchAll(pattern)];

function table(html: string, caption: string) {
  const found = all(html, /<table[\s\S]*?<\/table>/g).find(([one]) =>
    one.includes(`>${caption}`),
  );
  if (!found) throw new Error(`Sem a tabela "${caption}".`);
  const [, body] = found[0].split("<tbody>");
  return all(body, /<tr[\s\S]*?<\/tr>/g).map(([row]) =>
    all(row, /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g).map(([, cell]) => text(cell)),
  );
}
const figures = (html: string) =>
  all(
    /<ul aria-label="Indicadores"[\s\S]*?<\/ul>/.exec(html)![0],
    /<li[^>]*><p[^>]*>(.*?)<\/p><p[^>]*>(.*?)<\/p>/g,
  ).map(([, label, value]) => [label, text(value)]);

const section = (html: string, title: string) =>
  all(html, /<section[\s\S]*?<\/section>/g).find(([one]) =>
    one.includes(`>${title}</h2>`),
  )![0];
/** As barras deitadas: o texto de cada uma e a largura. */
const bars = (html: string, title: string) =>
  all(section(html, title), /<li[\s\S]*?<\/li>/g).map(([bar]) => ({
    text: text(bar),
    width: round(/width:([\d.]+)%/.exec(bar)![1]),
  }));

/** Só os dias com venda estão escritos à mão; nos outros, a linha é de zeros. */
const fill = (labels: string[], rows: string[][]) =>
  labels.map(
    (label) =>
      rows.find(([name]) => name === label) ??
      [label, "0", "R$ 0,00", "R$ 0,00", "R$ 0,00"],
  );
const digits = (money: string) => Number(money.replace(/\D/g, ""));
/** O gráfico da receita tem de receber o mesmo que a tabela mostra. */
function expectChart(step: ChartStep, rows: string[][]) {
  expect(session.charts).toHaveLength(1);
  const [chart] = session.charts as Chart[];
  expect(chart.step).toBe(step);
  expect(chartData(chart.points, chart.step)).toEqual(
    rows.map(([label, orders, , , sales]) => ({
      label,
      orders: Number(orders),
      salesCents: digits(sales),
    })),
  );
}

describe("novembro de 2007 na tela", () => {
  test("indicadores, conta do período e comparação com um mês negativo", async () => {
    const html = await finance(NOVEMBER);

    expect(figures(html)).toEqual(expected.FIGURES);
    expect(
      all(html, /<dt[^>]*>([\s\S]*?)<\/dt><dd[^>]*>(.*?)<\/dd>/g).map(
        ([, name, value]) => [
          text(name.replace(/<span aria-hidden[^>]*>.*?<\/span>/, "")),
          value,
        ],
      ),
    ).toEqual(expected.MATH);

    expect(table(html, "Período atual")).toEqual(expected.COMPARISON);
    expect(
      all(section(html, "Comparação de períodos"), /height:([\d.]+)%;(bottom|top):([\d.]+)%/g).map(
        ([, height, side, from]) => [round(height), side, round(from)],
      ),
    ).toEqual(expected.COMPARISON_COLUMNS);
    expect(text(html)).toContain(
      "Resultado negativo no período anterior: faltaram R$ 25,00 para cobrir as despesas.",
    );
    expect(html).not.toMatch(/lucro/i);
  });

  test("a receita por dia e por semana, no gráfico e na tabela", async () => {
    const days = fill(
      Array.from({ length: 30 }, (_, day) => `${String(day + 1).padStart(2, "0")}/11`),
      expected.DAYS,
    );
    expect(table(await finance(NOVEMBER), "Receita de vendas por dia")).toEqual(days);
    expectChart("day", days);

    session.charts = [];
    const weekly = await finance({ ...NOVEMBER, por: "semana" });
    expect(table(weekly, "Receita de vendas por semana")).toEqual(expected.WEEKS);
    expectChart("week", expected.WEEKS);
  });

  test("produtos, pagamentos e categorias, nas barras e nas tabelas", async () => {
    const html = await finance(NOVEMBER);

    for (const [title, caption, rows, widths] of [
      ["Produtos mais vendidos", "Produtos mais vendidos, em ordem", expected.PRODUCTS, expected.PRODUCT_BARS],
      ["Formas de pagamento", "Total pago por forma", expected.PAYMENTS, expected.PAYMENT_BARS],
      ["Despesas por categoria", "Despesas por categoria", expected.CATEGORIES, expected.CATEGORY_BARS],
    ] as const) {
      expect(table(html, caption)).toEqual(rows);

      const drawn = bars(html, title);
      expect(drawn.map(({ width }) => width)).toEqual(widths);
      drawn.forEach((bar, position) => {
        const row = rows[position];
        expect(bar.text.startsWith(row[0])).toBe(true);
        expect(bar.text.endsWith(row.slice(-2).join(" "))).toBe(true);
      });
    }
  });

  test("a tela de relatórios soma e lista o mesmo", async () => {
    const sales = text(await open(ReportsPage, NOVEMBER));
    expect(sales).toContain("Receita de vendas R$ 392,90 7 vendas");
    expect(sales).toContain("Taxas de entrega R$ 28,50");
    expect(sales.match(/Pedido \d+ R\$ [\d,]+/g)?.map((line) => line.split("R$ ")[1])).toEqual(
      ["42,00", "66,50", "100,00", "50,90", "77,00", "30,00", "55,00"],
    );

    const expenses = text(await open(ReportsPage, { ...NOVEMBER, aba: "despesas" }));
    expect(expenses).toContain("R$ 307,75");
    expect(expenses).toContain("=1+1");
  });
});

test("o ano inteiro por mês: cada venda fica no mês em que foi concluída", async () => {
  const html = await finance({ de: "2007-01-01", ate: "2007-12-31" });
  const months = fill(
    "jan fev mar abr mai jun jul ago set out nov dez".split(" ").map((month) => `${month}/2007`),
    expected.YEAR_MONTHS,
  );

  expect(figures(html)).toEqual(expected.YEAR_FIGURES);
  expect(table(html, "Receita de vendas por mês")).toEqual(months);
  expectChart("month", months);
});

test("a virada do ano separa o último instante de 2007 do primeiro de 2008", async () => {
  const html = await finance({ de: "2007-12-31", ate: "2008-01-01" });
  const rows = [
    ["31/12/07", "1", "R$ 90,00", "R$ 0,00", "R$ 90,00"],
    ["01/01/08", "1", "R$ 70,00", "R$ 0,00", "R$ 70,00"],
  ];
  expect(table(html, "Receita de vendas por dia")).toEqual(rows);
  expectChart("day", rows);
});

test("comparar com um mês sem nada diz que antes era zero", async () => {
  const html = await finance({ de: "2007-10-01", ate: "2007-10-31" });
  expect(table(html, "Período atual")).toEqual(expected.OCTOBER_COMPARISON);
  expect(text(html)).toContain("Resultado negativo no período atual: faltaram R$ 25,00");
});

test("um mês sem nada mostra zeros e frases, sem gráfico vazio", async () => {
  const html = await finance({ de: "2007-03-01", ate: "2007-03-31" });

  expect(figures(html)).toEqual(
    expected.FIGURES.map(([label, value]) => [
      label,
      label === "Ticket médio" ? "— sem vendas" : value.startsWith("R$") ? "R$ 0,00" : "0",
    ]),
  );
  expect(html.match(/Nenhuma venda neste período/g)).toHaveLength(3);
  expect(html.match(/Nenhuma despesa neste período/g)).toHaveLength(1);
  expect(html).toContain("Nenhuma venda nem despesa nos dois períodos");
  expect(html).not.toContain("<table");
  expect(session.charts).toEqual([]);
});

describe("os três arquivos", () => {
  /** `ignoreBOM` deixa o BOM no texto: sem ele, `text()` o esconderia. */
  async function download(relatorio: string, range: Query) {
    const query = new URLSearchParams({ relatorio, periodo: "personalizado", ...range });
    const answer = await GET(new Request(`http://localhost/admin/financeiro/exportar?${query}`));
    expect(answer.status).toBe(200);
    const bytes = new Uint8Array(await answer.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    return {
      name: answer.headers.get("Content-Disposition"),
      content: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes),
    };
  }

  test("vendas", async () => {
    const { name, content } = await download("vendas", NOVEMBER);
    expect(name).toBe('attachment; filename="vendas-2007-11-01-a-2007-11-30.csv"');

    const lines = content.split("\r\n");
    expect(lines.pop()).toBe("");
    expect(lines[0].startsWith("\uFEFFPedido;")).toBe(true);
    expect(lines.slice(1).every((line) => /^\d+;/.test(line))).toBe(true);
    expect(lines.map((line) => line.slice(line.indexOf(";") + 1))).toEqual(expected.SALES_LINES);
    // Nenhuma quebra solta: todas são CRLF.
    expect(content.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
  });

  test("despesas, com acento, aspas, quebra de linha, ; e =1+1", async () => {
    expect(await download("despesas", NOVEMBER)).toEqual({
      name: 'attachment; filename="despesas-2007-11-01-a-2007-11-30.csv"',
      content: expected.EXPENSES_FILE,
    });
  });

  test("resumo", async () => {
    expect(await download("resumo", NOVEMBER)).toEqual({
      name: 'attachment; filename="resumo-2007-11-01-a-2007-11-30.csv"',
      content: expected.SUMMARY_FILE,
    });
  });

  test("de um mês sem nada", async () => {
    const MARCH = { de: "2007-03-01", ate: "2007-03-31" };
    expect((await download("vendas", MARCH)).content).toBe(
      `\uFEFFPedido;${expected.SALES_LINES[0]}\r\n`,
    );
    expect((await download("despesas", MARCH)).content).toBe(
      `${expected.EXPENSES_FILE.split("\r\n")[0]}\r\n`,
    );
    expect((await download("resumo", MARCH)).content).toBe(expected.EMPTY_SUMMARY_FILE);
  });
});

// Por último: muda o pedido de 01/12, e dezembro perde R$ 10,00 de venda.
test("voltar uma etapa tira a venda do dia velho; concluir de novo a põe no novo", async () => {
  const december = async () =>
    figures(await finance({ de: "2007-12-01", ate: "2007-12-31" })).filter(([label]) =>
      ["Faturamento bruto", "Vendas concluídas"].includes(label),
    );
  const localToday = () => sql("select (now() at time zone 'America/Sao_Paulo')::date;");
  const id = sql(`select id from public.orders
    where customer_name = '${MARK}' and completed_at = '2007-12-01T00:00:00-02:00';`);
  const move = async (from_status: "completed" | "out", to_status: "completed" | "out") => {
    const { data, error } = await admin.rpc("set_order_status", { order_id: id, from_status, to_status });
    expect(error).toBeNull();
    expect(data).toEqual({ result: "ok", status: to_status });
  };
  // A prova pode passar da meia-noite: o período vai do dia de antes ao de depois.
  const start = localToday();
  const salesSince = async () => {
    const { completedOrders, grossCents } = await readFinancialSummary({
      from: start,
      to: localToday(),
      step: "day",
    });
    return { completedOrders, grossCents };
  };
  const before = await salesSince();

  expect(await december()).toEqual([["Faturamento bruto", "R$ 100,00"], ["Vendas concluídas", "2"]]);

  await move("completed", "out");
  const without = [["Faturamento bruto", "R$ 90,00"], ["Vendas concluídas", "1"]];
  expect(await december()).toEqual(without);
  expect(await salesSince()).toEqual(before);

  await move("out", "completed");
  expect(await december()).toEqual(without);
  expect(await salesSince()).toEqual({
    completedOrders: before.completedOrders + 1,
    grossCents: before.grossCents + 1000,
  });
});
