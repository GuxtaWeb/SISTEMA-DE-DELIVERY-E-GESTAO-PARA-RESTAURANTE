import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { CustomerDetail as Customer } from "@/types/customer";
import { CustomerDetail } from "./customer-detail";
import { CustomerList } from "./customer-list";

vi.mock("@/app/admin/(painel)/clientes/actions", () => ({}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({}),
}));
// Fechado, o diálogo não vai ao HTML: aqui se lê o que ele diz.
vi.mock("@/components/ui/confirm-dialog", () => ({
  ConfirmDialog: (props: { title: string; children: ReactNode }) =>
    createElement("div", null, props.title, props.children),
}));

const timeZone = "America/Sao_Paulo";
const at = "2026-12-24T15:00:00Z";
const summary = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Ana Souza",
  phone: "11900000001",
  orders: 1,
  spentCents: 3290,
  lastOrderAt: at,
};
const customer: Customer = {
  ...summary,
  createdAt: at,
  addresses: [],
  ordersTotal: 25,
  orderList: [
    {
      id: "1",
      number: 7,
      status: "completed",
      fulfillment: "pickup",
      totalCents: 3290,
      paymentMethod: "pix",
      paymentStatus: "paid",
      createdAt: at,
    },
  ],
};

/** O texto como se lê, sem as marcas que o React põe entre os pedaços. */
const list = (total: number, customers = [summary]) =>
  renderToString(
    createElement(CustomerList, { initial: { total, customers, timeZone } }),
  ).replaceAll("<!-- -->", "");
const detail = (data: Partial<Customer> = {}, page = 1) =>
  renderToString(
    createElement(CustomerDetail, {
      customer: { ...customer, ...data },
      timeZone,
      page,
    }),
  ).replaceAll("<!-- -->", "");

test("a lista tem rótulo, contagem falada e a linha que leva à ficha", () => {
  const html = list(1);

  expect(html).toContain("Buscar por nome ou telefone");
  expect(html).toMatch(/type="search"/);
  expect(html).toContain('aria-live="polite"');
  expect(html).toContain(`href="/admin/clientes/${summary.id}"`);
  expect(html).toContain("(11) 90000-0001");
  expect(html).toContain("1 pedido");
  expect(html).toContain("último em 24/12/2026");
  expect(html).not.toContain("Próxima");
  // Sem nome no campo, um envio antes do JavaScript não leva a busca ao endereço.
  expect(html).not.toMatch(/<input[^>]*\sname=/);
});

test("com mais de uma página, há onde ir", () => {
  const html = list(45);

  expect(html).toContain("Página 1 de 3");
  expect(html).toContain("Próxima");
});

test("sem cliente nenhum, diz de onde eles vêm", () => {
  expect(list(0, [])).toContain("Quem fizer um pedido aparece aqui.");
});

test("a ficha mostra contatos, números e o pedido com o caminho", () => {
  const html = detail();

  expect(html).toContain('href="https://wa.me/5511900000001"');
  expect(html).toContain('href="tel:+5511900000001"');
  expect(html).toContain("noreferrer");
  expect(html).toContain("só pedidos concluídos");
  expect(html).toContain("Nenhum endereço: só retirou no balcão");
  expect(html).toContain('href="/admin/pedidos?pedido=7"');
  expect(html).toContain("Concluído");
  expect(html).toContain("Retirada");
  expect(html).toContain("Todos os clientes");
  expect(html).toContain("Página 1 de 2");
  expect(html).toContain(`href="/admin/clientes/${customer.id}?pagina=2"`);
});

test("sem número válido, o telefone é só texto", () => {
  const html = detail({ phone: "123" });

  expect(html).toContain("123");
  expect(html).not.toContain("wa.me");
  expect(html).not.toContain("tel:");
});

test("página além do fim leva de volta ao começo", () => {
  const html = detail({ orderList: [] }, 9);

  expect(html).toContain("Não há pedidos nesta página.");
  expect(html).toContain(`href="/admin/clientes/${customer.id}"`);
});

test("apagar os dados diz o que some e o que fica", () => {
  const html = detail().replaceAll(/<\/?strong>/g, "");

  expect(html).toContain("Apagar os dados de Ana Souza?");
  expect(html).toContain(
    "Some: o nome, o telefone, os endereços e as observações escritas nos pedidos.",
  );
  expect(html).toContain("Fica: 25 pedidos, com itens, valores e datas");
  expect(html).toContain("O financeiro não muda.");
  expect(html).toContain("Não dá para desfazer.");
  expect(detail({ ordersTotal: 1 })).toContain("sem dizer de quem era.");
});
