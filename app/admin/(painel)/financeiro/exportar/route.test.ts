import { beforeEach, expect, test, vi } from "vitest";
import type { SoldOrder } from "@/types/finance";
import { GET } from "./route";

const fake = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  summary: vi.fn(),
  sales: vi.fn(),
  expenses: vi.fn(),
}));

vi.mock("@/services/auth", () => ({ requireAdmin: fake.requireAdmin }));
vi.mock("@/services/panel-finance", () => ({ readFinancialSummary: fake.summary }));
vi.mock("@/services/panel-reports", () => ({
  readAllSales: fake.sales,
  readAllExpenses: fake.expenses,
}));
vi.mock("@/services/restaurant", () => ({
  getRestaurant: async () => ({ operation: { timeZone: "America/Sao_Paulo" } }),
}));

const get = (query: string) =>
  GET(new Request(`https://loja.exemplo/admin/financeiro/exportar?${query}`));
const DAYS = "periodo=personalizado&de=2026-12-01&ate=2026-12-10";

const sale = (number: number): SoldOrder => ({
  id: `o${number}`,
  number,
  completedAt: "2026-12-02T03:00:00+00:00",
  fulfillment: "pickup",
  paymentMethod: "pix",
  paymentStatus: "paid",
  grossCents: 1000,
  discountCents: 0,
  deliveryFeeCents: 0,
  totalCents: 1000,
});
const sums = {
  completedOrders: 1,
  cancelledOrders: 0,
  grossCents: 1000,
  discountCents: 0,
  deliveryFeeCents: 0,
  expenseCents: 0,
};
/** Os lotes que o serviço devolve. Um erro no meio é uma leitura que falhou. */
async function* batches<Row>(...parts: (Row[] | Error)[]) {
  for (const part of parts) {
    if (part instanceof Error) throw part;
    yield part;
  }
}
const broken = () => new Error("Não deu para ler as vendas (57014).");
const nothingRead = () => {
  for (const read of [fake.summary, fake.sales, fake.expenses]) {
    expect(read).not.toHaveBeenCalled();
  }
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-26T15:00:00Z"), toFake: ["Date"] });
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.summary.mockResolvedValue(sums);
  fake.sales.mockImplementation(() => batches([sale(1), sale(2)], [sale(3)]));
  fake.expenses.mockImplementation(() => batches());
});

test("junta os lotes em um arquivo só, com um cabeçalho e o BOM", async () => {
  const response = await get(`relatorio=vendas&${DAYS}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const text = new TextDecoder().decode(bytes);

  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(text.split("\r\n").map((line) => line.split(";")[0])).toEqual([
    "Pedido",
    "1",
    "2",
    "3",
    "",
  ]);
  expect(text).toContain("1;02/12/2026 00:00;Retirada;Pix;Pago;10,00;");
  expect(fake.sales).toHaveBeenCalledWith({
    from: "2026-12-01",
    to: "2026-12-10",
    timeZone: "America/Sao_Paulo",
  });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
  expect(response.headers.get("content-disposition")).toBe(
    'attachment; filename="vendas-2026-12-01-a-2026-12-10.csv"',
  );
});

test("período sem nada é só o cabeçalho", async () => {
  const response = await get(`relatorio=despesas&${DAYS}`);
  expect(await response.text()).toBe("Data;Nome;Categoria;Valor;Descrição\r\n");
});

test("o resumo lê os dois períodos, e aceita as datas escolhidas", async () => {
  const response = await get(
    `relatorio=resumo&${DAYS}&comparar=datas&comparar_de=2025-12-01&comparar_ate=2025-12-10`,
  );
  expect(await response.text()).toContain("Receita de vendas;10,00;10,00;0,00;0\r\n");
  expect(fake.summary.mock.calls).toEqual([
    [{ from: "2026-12-01", to: "2026-12-10", step: "month" }],
    [{ from: "2025-12-01", to: "2025-12-10", step: "month" }],
  ]);
});

test("a falha no meio derruba o download, e o registro só tem o código", async () => {
  fake.sales.mockImplementation(() => batches([sale(1)], broken()));
  const response = await get(`relatorio=vendas&${DAYS}`);

  expect(response.status).toBe(200);
  await expect(response.text()).rejects.toThrow("O relatório parou no meio.");
  expect(vi.mocked(console.error).mock.calls).toEqual([
    ["Não deu para montar o relatório.", { code: "57014" }],
  ]);
});

test("a falha antes do primeiro lote é 503, e não um arquivo vazio", async () => {
  fake.sales.mockImplementation(() => batches(broken()));
  const response = await get(`relatorio=vendas&${DAYS}`);

  expect(response.status).toBe(503);
  expect(response.headers.get("content-disposition")).toBeNull();
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

test("quem cancela o download para a leitura", async () => {
  let isDone = false;
  fake.sales.mockImplementation(async function* () {
    try {
      while (true) yield [sale(1)];
    } finally {
      isDone = true;
    }
  });
  const response = await get(`relatorio=vendas&${DAYS}`);
  await response.body!.cancel();
  expect(isDone).toBe(true);
});

test.each([
  "",
  "relatorio=clientes",
  "relatorio=vendas&periodo=personalizado&de=2026-12-10&ate=2026-12-01",
  `relatorio=resumo&${DAYS}&comparar=datas&comparar_de=2025-12-01`,
])("pedido inválido (%j) é 400, e nada é lido", async (query) => {
  const response = await get(query);
  expect(response.status).toBe(400);
  expect(await response.text()).not.toBe("");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  nothingRead();
});

test("a comparação errada não impede o arquivo de vendas", async () => {
  const response = await get(
    `relatorio=vendas&${DAYS}&comparar=datas&comparar_de=2025-12-01`,
  );
  expect(response.status).toBe(200);
});

test("o desvio de quem não é administrador segue adiante, e nada é lido", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: "NEXT_REDIRECT;replace;/admin/login;307;",
  });
  fake.requireAdmin.mockRejectedValue(redirect);
  await expect(get(`relatorio=vendas&${DAYS}`)).rejects.toBe(redirect);
  nothingRead();
});
