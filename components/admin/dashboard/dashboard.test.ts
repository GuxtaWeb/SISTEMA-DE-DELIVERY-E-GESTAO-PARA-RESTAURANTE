import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { OrdersSource } from "@/components/admin/orders/orders-source";
import { listSetup, type StoreSetup } from "@/lib/panel/setup";
import type { AdminOrder } from "@/types/order";
import type { OperationMode } from "@/types/restaurant";
import type { RecentSale, SalesSummary } from "@/types/sales";
import { MoneyValue } from "./money-value";
import { PendingCard } from "./pending-card";
import { PeriodNumbers } from "./period-numbers";
import { PeriodPicker } from "./period-picker";
import { ReadFailed } from "./read-failed";
import { RecentList } from "./recent-list";
import { SetupList } from "./setup-list";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

/** O texto como se lê, sem as marcas do React nem o espaço fixo do real. */
const render = (node: ReactNode) =>
  renderToString(node).replaceAll("<!-- -->", "").replaceAll("\u00a0", " ");

const summary: SalesSummary = {
  orders: 2,
  salesCents: 5000,
  deliveryFeeCents: 700,
  averageTicketCents: 2500,
  step: "hour",
  points: [{ at: "2026-12-24T18:00", orders: 2, salesCents: 5000 }],
  topProducts: [{ name: "X-salada", quantity: 3, salesCents: 5000 }],
};
const nothing: SalesSummary = {
  orders: 0,
  salesCents: 0,
  deliveryFeeCents: 0,
  averageTicketCents: null,
  step: "day",
  points: [{ at: "2026-12-24", orders: 0, salesCents: 0 }],
  topProducts: [],
};

test("os números do período, os mais vendidos e a tabela", () => {
  const html = render(createElement(PeriodNumbers, { summary }));

  expect(html).toContain("R$ 50,00");
  expect(html).toContain("Receita de vendas");
  expect(html).not.toContain("Faturamento");
  expect(html).toContain("já com desconto, sem a taxa de entrega");
  expect(html).toContain("R$ 25,00");
  expect(html).toContain("R$ 7,00");
  expect(html).toMatch(/<ol[\s\S]*X-salada[\s\S]*3 vendidos/);
  expect(html).toContain("Ver os números");
  expect(html).toContain("<caption");
  expect(html).toContain("18h");
});

test("sem venda: zeros, o aviso e nenhum NaN", () => {
  const html = render(
    createElement(PeriodNumbers, { summary: nothing, chart: "desenho" }),
  );

  expect(html).toContain("R$ 0,00");
  expect(html).toContain("sem vendas");
  expect(html).toContain("Nenhuma venda neste período");
  expect(html).not.toContain("<table");
  expect(html).not.toContain("desenho");
  expect(html).not.toContain("NaN");
});

const picker = (period: Parameters<typeof PeriodPicker>[0]["period"]) =>
  render(createElement(PeriodPicker, { period, today: "2026-12-24" }));

test("o período atual é marcado, e os outros são links", () => {
  const html = picker({ key: "7-dias", from: "a", to: "b" });

  expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>7 dias/);
  expect(html.match(/aria-current/g)).toHaveLength(1);
  expect(html).toContain('href="/admin/dashboard?periodo=ontem"');
  expect(html).not.toContain("<form");
});

test("escolher datas: formulário no endereço, até hoje, sem alerta", () => {
  const html = picker({
    key: "personalizado",
    from: "",
    to: "",
    error: "Escolha a data de início e a de fim.",
  });

  expect(html).toContain('name="periodo"');
  expect(html).toContain('name="de"');
  expect(html).toContain('name="ate"');
  expect(html.match(/max="2026-12-24"/g)).toHaveLength(2);
  expect(html).toContain("Ver vendas");
  // Ainda sem data nenhuma não é erro para a pessoa.
  expect(html).not.toContain('role="alert"');
});

test("data recusada: aviso ligado aos campos e o digitado continua", () => {
  const html = picker({
    key: "personalizado",
    from: "2026-12-10",
    to: "2026-12-01",
    error: "A data de fim vem antes da de início.",
  });

  expect(html).toContain('value="2026-12-10"');
  expect(html.match(/aria-invalid="true"/g)).toHaveLength(2);
  const id = /<div id="([^"]+)" role="alert"/.exec(html)![1];
  expect(html.split(`aria-describedby="${id}"`)).toHaveLength(3);
});

const sale: RecentSale = {
  id: "1",
  number: 7,
  customerName: "Ana Souza",
  fulfillment: "delivery",
  totalCents: 5700,
  deliveryFeeCents: 700,
  completedAt: "2026-12-22T22:42:00Z",
};
const recent = (sales: RecentSale[]) =>
  render(
    createElement(RecentList, {
      sales,
      timeZone: "America/Sao_Paulo",
      now: Date.parse("2026-12-24T12:00:00Z"),
    }),
  );

test("a venda recente leva ao pedido e diz a entrega", () => {
  const html = recent([sale]);

  expect(html).toContain('href="/admin/pedidos?pedido=7"');
  expect(html).toContain("22/12, 19:42");
  expect(html).toContain("R$ 57,00");
  expect(html).toContain("inclui R$ 7,00 de entrega");
  expect(recent([{ ...sale, deliveryFeeCents: 0 }])).not.toContain("inclui");
  expect(recent([{ ...sale, customerName: null }])).toContain("Cliente apagado");
});

test("sem venda recente, diz quando aparece", () => {
  expect(recent([])).toContain(
    "Quando você concluir um pedido, ele aparece aqui.",
  );
});

test("leitura que falha não inventa número", () => {
  const html = render(createElement(MoneyValue, { cents: null }));

  expect(html).toContain("Não deu para ler as vendas");
  expect(html).toContain("Tentar de novo");
  expect(html).not.toContain("R$");
});

const pending = (orders: AdminOrder[] | null) =>
  render(
    createElement(
      OrdersSource,
      {
        orders,
        timeZone: "UTC",
        isLive: true,
        changeStatus: vi.fn(),
        changePayment: vi.fn(),
      },
      createElement(PendingCard),
    ),
  );

test("aguardando confirmação vem da escuta que o painel já tem", () => {
  expect(pending(null)).toContain("…");
  const html = pending([{ status: "pending" } as AdminOrder]);

  expect(html).toContain('href="/admin/pedidos"');
  expect(html).toMatch(/>1</);
});

const complete: StoreSetup = {
  name: "Cantina",
  phone: "1133334444",
  address: "Rua das Flores, 10",
  categories: "visible",
  products: "visible",
  hasHours: true,
  acceptsPickup: true,
  area: {
    cityCepRanges: [],
    zones: [],
    defaultFeeCents: 0,
    defaultMinOrderCents: 0,
  },
  payments: ["cash"],
};
const setup = (
  changes: Partial<StoreSetup>,
  mode: OperationMode = "schedule",
) =>
  render(
    createElement(SetupList, {
      steps: listSetup({ ...complete, ...changes }),
      text: "Sua loja está fechada.",
      mode,
    }),
  );

test("a lista do que falta: cinco passos, os prontos por escrito", () => {
  const html = setup({ categories: "none", products: "none", hasHours: false });

  expect(html).toContain("Sua loja está fechada.");
  expect(html).toContain("3 de 5 prontos");
  // O título recebe o foco de quem vem do "Ver o que falta".
  expect(html).toMatch(/<h2[^>]*tabindex="-1"[^>]*>O que falta para abrir a loja/);
  expect(html.match(/<li/g)).toHaveLength(5);
  expect(html.match(/>Pronto</g)).toHaveLength(3);
  expect(html.match(/<a /g)).toHaveLength(2);
  expect(html).toMatch(
    /Nome e telefone[\s\S]*\/admin\/categorias\/nova[\s\S]*\/admin\/configuracoes\/horarios[\s\S]*Entrega ou retirada[\s\S]*Formas de pagamento/,
  );
});

test("com tudo pronto e a loja aberta, a lista some", () => {
  expect(setup({})).toBe("");
  expect(setup({}, "open")).toBe("");
});

test("com tudo pronto e a loja fechada, diz que falta abrir e como", () => {
  const html = setup({}, "closed");

  expect(html).toMatch(/<h2[^>]*tabindex="-1"[^>]*>Falta abrir a loja/);
  expect(html).toContain("Seguir os horários");
  expect(html).toContain("Abrir agora");
  expect(html).not.toContain("<li");
});

test("a falha diz o que não deu para ler", () => {
  const html = render(createElement(ReadFailed, { text: "Não deu para conferir" }));

  expect(html).toContain("Não deu para conferir");
  expect(html).not.toContain("vendas");
});
