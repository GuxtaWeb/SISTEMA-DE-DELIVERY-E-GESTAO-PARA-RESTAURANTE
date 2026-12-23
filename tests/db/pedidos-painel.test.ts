// A leitura do painel pela API: quem a recebe e o que entra em cada dia.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";
import { localDay, startOfDay } from "@/lib/orders/day";
import { readPanelRows, type PanelFilter } from "@/services/db/orders";
import {
  createAccount,
  deleteAccounts,
  removeRole,
  sql,
  visitorClient,
} from "./local-supabase";

type Client = ReturnType<typeof visitorClient>;

const timeZone = "America/Sao_Paulo";
const today = localDay(new Date(), timeZone);
const midnight = startOfDay(today, timeZone).getTime();
const HOUR = 3_600_000;
const at = (hours: number) => new Date(midnight + hours * HOUR).toISOString();
const yesterday = localDay(new Date(midnight - HOUR), timeZone);

const orders: { id: string; number: number }[] = [];

function createOrder(
  status: "pending" | "completed" | "cancelled",
  createdAt: string,
  closedAt?: string,
) {
  const id = randomUUID();
  const column = status === "pending" ? null : `${status}_at`;
  const number = Number(
    sql(`insert into public.orders (id, idempotency_key, customer_name, customer_phone,
        fulfillment, subtotal_cents, discount_cents, delivery_fee_cents, total_cents,
        payment_method, status, created_at${column ? `, ${column}` : ""})
      values ('${id}', gen_random_uuid(), 'Pessoa de prova', '11912345678', 'pickup', 100, 0, 0,
        100, 'cash', '${status}', '${createdAt}'${column ? `, '${closedAt}'` : ""})
      returning number;`),
  );
  const order = { id, number };
  orders.push(order);
  return order;
}

/** Fora de ordem de propósito: quem ordena é o `created_at`. */
function addItems(orderId: string) {
  for (const [name, microsecond] of [["Segundo", 2], ["Primeiro", 1]]) {
    const item = randomUUID();
    sql(`insert into public.order_items (id, order_id, name, unit_price_cents, unit_discount_cents,
        quantity, created_at)
      values ('${item}', '${orderId}', '${name}', 50, 0, 1, '${at(-500)}'::timestamptz
        + interval '${microsecond} microseconds');
      insert into public.order_item_options (order_item_id, group_name, kind, name, price_cents,
        quantity, created_at)
      select '${item}', 'Grupo', 'extra', o.name, 0, 1, '${at(-500)}'::timestamptz
        + o.n * interval '1 microsecond'
      from (values ('B', 2), ('A', 1), ('C', 3)) as o(name, n);`);
  }
}

let admin: Client;
let common: Client;
let former: Client;
let made: Record<
  | "oldPending"
  | "doneToday"
  | "cancelledToday"
  | "doneYesterday"
  | "cancelledYesterday"
  | "doneBefore",
  { id: string; number: number }
>;

beforeAll(async () => {
  [admin, common, former] = await Promise.all([
    createAccount("admin"),
    createAccount(),
    createAccount("admin"),
  ]);
  await removeRole(former);
  made = {
    oldPending: createOrder("pending", at(-500)),
    doneToday: createOrder("completed", at(-500), at(0)),
    cancelledToday: createOrder("cancelled", at(-30), at(0)),
    doneYesterday: createOrder("completed", at(-30), at(-0.5)),
    cancelledYesterday: createOrder("cancelled", at(-30), at(-2)),
    doneBefore: createOrder("completed", at(-500), at(-400)),
  };
  addItems(made.oldPending.id);
});

afterAll(async () => {
  try {
    if (orders.length) {
      sql(`delete from public.orders where id in (${orders.map(({ id }) => `'${id}'`)});`);
    }
  } finally {
    await deleteAccounts();
  }
});

/** Só os deste arquivo: o banco é dividido. */
async function read(client: Client, filter: Partial<PanelFilter> = {}) {
  const rows = await readPanelRows(client, {
    day: today,
    today,
    timeZone,
    ...filter,
  });
  const mine = new Map(orders.map(({ id }) => [id, true]));
  return rows.filter(({ id }) => mine.has(id));
}

const idsOf = (list: { id: string }[]) => list.map(({ id }) => id).sort();
const expected = (...keys: (keyof typeof made)[]) =>
  idsOf(keys.map((key) => made[key]));

test("hoje: os em andamento de qualquer data e os encerrados de hoje", async () => {
  expect(idsOf(await read(admin))).toEqual(
    expected("oldPending", "doneToday", "cancelledToday"),
  );
});

test("outro dia: os encerrados dele, sem os de hoje", async () => {
  expect(idsOf(await read(admin, { day: yesterday }))).toEqual(
    expected("oldPending", "doneYesterday", "cancelledYesterday"),
  );
});

test("o pedido aberto na tela vem seja de que dia for", async () => {
  const rows = await read(admin, { keep: made.doneBefore.number });

  expect(idsOf(rows)).toEqual(
    expected("oldPending", "doneToday", "cancelledToday", "doneBefore"),
  );
});

test("itens e opções na ordem em que entraram, com o telefone", async () => {
  const order = (await read(admin)).find(({ id }) => id === made.oldPending.id)!;

  expect(order.customerPhone).toBe("11912345678");
  expect(order.address).toBeNull();
  expect(order.items.map(({ name }) => name)).toEqual(["Primeiro", "Segundo"]);
  for (const item of order.items) {
    expect(item.options.map(({ name }) => name)).toEqual(["A", "B", "C"]);
  }
});

test("conta comum, ex-administrador e visitante não recebem nada", async () => {
  const keep = made.doneBefore.number;
  for (const client of [common, former]) {
    expect(
      await readPanelRows(client, { day: today, today, timeZone, keep }),
    ).toEqual([]);
  }
  // O visitante nem tem a permissão de ler a tabela.
  await expect(
    readPanelRows(visitorClient(), { day: today, today, timeZone, keep }),
  ).rejects.toMatchObject({
    message: "Não deu para ler os pedidos.",
    code: "42501",
  });
});
