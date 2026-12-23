// O caminho inteiro contra o banco local: o pedido nasce na ação do checkout, o painel o lê e
// muda com a sessão de quem entrou, e a página do cliente acompanha.
// Só o que o Next daria é falso: cabeçalhos, cookies e o aviso de cache velho.
import { createHmac, randomInt, randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { placeOrder } from "@/app/(store)/checkout/actions";
import { readOrder } from "@/app/(store)/pedido/[id]/read-order";
import { changeOrderPayment, changeOrderStatus } from "@/app/admin/(painel)/pedidos/actions";
import { sessionCookieOptions } from "@/lib/supabase/session";
import { findOrder } from "@/services/orders";
import { readPanelOrders } from "@/services/panel-orders";
import { getRealtimeToken } from "@/services/realtime-token";
import type { OrderRequest, PlaceOrderResult } from "@/types/checkout";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  serviceClient,
  sql,
  visitorClient,
} from "./local-supabase";

type Jar = { name: string; value: string }[];

/** Quem está pedindo: o endereço e os cookies. */
const caller = vi.hoisted(() => ({ ip: "", jar: [] as { name: string; value: string }[] }));
vi.mock("next/cache", async (original) => ({
  ...(await original<object>()),
  updateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("next/server", async (original) => ({
  ...(await original<object>()),
  connection: async () => {},
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": caller.ip }),
  cookies: async () => ({ getAll: () => caller.jar, set: () => {} }),
}));

const NAME = "Zuleica de prova";
const STREET = "Rua que não pode vazar";
const own = { category: randomUUID(), product: randomUUID(), stranger: randomUUID(), zone: randomUUID() };
const group = randomUUID();
const option = randomUUID();
const slug = `completo-${randomUUID()}`;
const keys: string[] = [];
const phones: string[] = [];
const ips: string[] = [];
const tokens: string[] = [];
const logged: string[] = [];
let originalSettings: string;
let admin: Jar;
let common: Jar;
let former: Jar;

/** Um IP por teste: a contagem de um não gasta a do outro. */
function newIp() {
  caller.ip = `198.51.${randomInt(256)}.${randomInt(256)}`;
  ips.push(caller.ip);
}

/** Os cookies como a loja os grava para a sessão desta conta. */
async function jarOf(client: ReturnType<typeof visitorClient>): Promise<Jar> {
  const { data } = await client.auth.getSession();
  const jar = new Map<string, string>();
  const writer = createServerClient(local.url, local.publishableKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => [],
      setAll: (list) => list.forEach(({ name, value }) => value && jar.set(name, value)),
    },
  });
  const { error } = await writer.auth.setSession(data.session!);
  if (error) throw error;
  await vi.waitFor(() => expect(jar.size).toBeGreaterThan(0));
  return [...jar].map(([name, value]) => ({ name, value }));
}

/** Dois pratos a 1500, mais 500 de entrega. */
function order(details: Partial<OrderRequest["details"]> = {}): OrderRequest {
  const key = randomUUID();
  const phone = `119${String(randomInt(1e8)).padStart(8, "0")}`;
  keys.push(key);
  phones.push(phone);
  return {
    key,
    seenTotalCents: 3500,
    details: {
      name: NAME,
      phone,
      address: {
        cep: "01999996",
        street: STREET,
        number: "77",
        neighborhood: "Bairro de prova",
        complement: "",
        reference: "",
      },
      payment: "pix",
      changeForCents: null,
      scheduledFor: null,
      ...details,
    },
    items: [{ productId: own.product, quantity: 2, note: "", options: [] }],
  };
}

function tokenOf(result: PlaceOrderResult): string {
  if (!("token" in result)) throw new Error(`Não gravou: ${result.result}.`);
  tokens.push(result.token);
  return result.token;
}

const idOf = (token: string) =>
  sql(`select id from public.orders where public_token = '${token}';`);
const stored = (key: string) =>
  Number(sql(`select count(*) from public.orders where idempotency_key = '${key}';`));

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  vi.stubEnv("SUPABASE_SECRET_KEY", local.secretKey);
  for (const level of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...parts) => {
      logged.push(parts.map((part) => (part instanceof Error ? part.stack : JSON.stringify(part))).join(" "));
    });
  }
  originalSettings = sql(
    `select format('%L, %L, %s, %L, %L, %L', operation_mode, scheduling_enabled, scheduling_max_days,
      pix_key, pix_name, pix_city) from public.restaurant_settings;`,
  );
  sql(`begin;
    insert into public.categories (id, slug, name, description, scene)
      values ('${own.category}', '${slug}', 'Categoria de prova', 'Prova', 'brasa');
    insert into public.products (id, category_id, slug, name, description, price_cents) values
      ('${own.product}', '${own.category}', '${slug}', 'Prato de prova', 'Prova', 1500),
      ('${own.stranger}', '${own.category}', '${slug}-2', 'Outro prato', 'Prova', 1500);
    insert into public.product_option_groups (id, name, kind, min_select, max_select)
      values ('${group}', 'Extras de prova', 'extra', 0, 3);
    insert into public.product_options (id, group_id, name, price_cents, max_quantity)
      values ('${option}', '${group}', 'Extra de prova', 700, 2);
    insert into public.product_option_group_links (product_id, group_id)
      values ('${own.product}', '${group}');
    insert into public.delivery_zones (id, name, cep_ranges, fee_cents, min_order_cents)
      values ('${own.zone}', 'Região de prova', '[{"from":"01999996","to":"01999996"}]', 500, 0);
    update public.restaurant_settings set operation_mode = 'open', scheduling_enabled = true,
      scheduling_max_days = 2, pix_key = 'prova@example.com', pix_name = 'Prova', pix_city = 'Prova';
    commit;`);
  const clients = await Promise.all([createAccount("admin"), createAccount(), createAccount("admin")]);
  [admin, common, former] = await Promise.all(clients.map(jarOf));
  await removeRole(clients[2]);
});

beforeEach(() => {
  newIp();
  caller.jar = [];
});

afterAll(async () => {
  vi.restoreAllMocks();
  const list = (values: string[]) => values.map((value) => `'${value}'`).join(",") || "null";
  try {
    sql(`update public.restaurant_settings set (operation_mode, scheduling_enabled, scheduling_max_days,
        pix_key, pix_name, pix_city) = (${originalSettings});
      delete from public.orders where idempotency_key in (${list(keys)});
      delete from public.customers where phone in (${list(phones)});
      delete from public.delivery_zones where id = '${own.zone}';
      delete from public.products where id in (${list([own.product, own.stranger])});
      delete from public.product_option_groups where id = '${group}';
      delete from public.categories where id = '${own.category}';`);
    const hits = ips.map((ip) =>
      createHmac("sha256", local.secretKey).update(`pedido:${ip}`).digest("hex"),
    );
    const { error } = await serviceClient().from("rate_limits").delete().in("key", hits);
    if (error) throw error;
  } finally {
    vi.unstubAllEnvs();
    await deleteAccounts();
  }
}, 60_000);

describe("do checkout ao painel e à página do cliente", () => {
  test("pedido Pix marcado: o painel o vê, e só o administrador diz que foi pago", async () => {
    const scheduledFor = sql(
      `select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
       from generate_series(date_trunc('hour', now()) + interval '1 hour', now() + interval '1 day', '30 min') as t
       where private.is_in_shift(t) limit 1;`,
    );
    const request = order({ scheduledFor });
    // Quem pede tenta já sair pago, entregue e com desconto.
    const token = tokenOf(
      await placeOrder({
        ...request,
        status: "completed",
        paymentStatus: "paid",
        payment_status: "paid",
        discountCents: 3499,
        deliveryFeeCents: 0,
        details: { ...request.details, paymentStatus: "paid" },
      }),
    );
    const id = idOf(token);

    caller.jar = admin;
    const shown = (await readPanelOrders({})).orders.find((each) => each.id === id)!;
    expect(shown).toMatchObject({
      status: "pending",
      paymentStatus: "pending",
      customerName: NAME,
      customerPhone: request.details.phone,
      discountCents: 0,
      deliveryFeeCents: 500,
      totalCents: 3500,
    });
    expect(Date.parse(shown.scheduledFor!)).toBe(Date.parse(scheduledFor));

    // Concluir não marca como pago; cancelar tira o código Pix, e reabrir o devolve.
    const steps = ["pending", "confirmed", "preparing", "out", "completed"] as const;
    for (const [index, to] of steps.slice(1).entries()) {
      expect(await changeOrderStatus(id, steps[index], to)).toEqual({ result: "ok", status: to });
      expect(await readOrder(token)).toMatchObject({ status: to, paymentStatus: "pending" });
    }
    await changeOrderStatus(id, "completed", "out");
    await changeOrderStatus(id, "out", "cancelled");
    expect(await readOrder(token)).toMatchObject({ status: "cancelled", pix: null });
    await changeOrderStatus(id, "cancelled", "out");
    expect(await readOrder(token)).toMatchObject({ status: "out", pix: { key: "prova@example.com" } });

    expect(await changeOrderPayment(id, "paid")).toEqual({ result: "ok", status: "paid" });
    expect(await readOrder(token)).toMatchObject({ paymentStatus: "paid", pix: null });
  });

  test("visitante, conta comum e ex-administrador não executam nada do painel", async () => {
    const token = tokenOf(await placeOrder(order()));
    const id = idOf(token);

    for (const [who, jar] of Object.entries({ visitante: [], comum: common, ex: former })) {
      caller.jar = jar;
      for (const attempt of [
        () => changeOrderStatus(id, "pending", "confirmed"),
        () => changeOrderPayment(id, "paid"),
        () => getRealtimeToken(),
      ]) {
        await expect(attempt(), who).rejects.toThrow("NEXT_REDIRECT");
      }
      // Sem passar pela conferência da rota, a RLS ainda segura.
      const rows = await readPanelOrders({}).then(({ orders }) => orders, () => []);
      expect(rows, who).toEqual([]);
    }
    expect(await readOrder(token)).toMatchObject({ status: "pending", paymentStatus: "pending" });

    // Controle: as mesmas chamadas funcionam para quem é administrador.
    caller.jar = admin;
    expect((await getRealtimeToken()).token).toBeTruthy();
    expect((await readPanelOrders({})).orders.map((each) => each.id)).toContain(id);
  });
});

describe("envios ao mesmo tempo", () => {
  test("duas abas com a mesma chave e carrinhos diferentes: um pedido, inteiro de uma delas", async () => {
    const first = order();
    const carts = [1, 2, 3, 4].map((quantity) => ({
      ...first,
      seenTotalCents: 1500 * quantity + 500,
      items: [{ ...first.items[0], quantity, note: `aba ${quantity}` }],
    }));

    const answers = await Promise.all(carts.map((cart) => placeOrder(cart)));

    expect(answers.map(({ result }) => result).sort()).toEqual([
      "created", "existing", "existing", "existing",
    ]);
    expect(new Set(answers.map(tokenOf)).size).toBe(1);
    expect(stored(first.key)).toBe(1);
    const winner = carts[answers.findIndex(({ result }) => result === "created")];
    const items = [{ quantity: winner.items[0].quantity, note: winner.items[0].note }];
    expect(await readOrder(tokenOf(answers[0]))).toMatchObject({
      totalCents: winner.seenTotalCents,
      items,
    });
    // A aba que perdeu recebe o que virou pedido: é só isso que sai do carrinho dela.
    for (const answer of answers.filter(({ result }) => result === "existing")) {
      expect(answer).toMatchObject({ items });
    }
  });

  test("a loja fecha ou o preço muda depois do envio: repetir devolve o pedido, e outro é recusado", async () => {
    const request = order();
    const token = tokenOf(await placeOrder(request));
    sql(`update public.restaurant_settings set operation_mode = 'closed';
      update public.products set price_cents = 9900 where id = '${own.product}';`);
    try {
      expect(await placeOrder(request)).toMatchObject({ result: "existing", token });
      expect(await placeOrder(order())).toEqual({ result: "refused", reason: "closed" });
      sql("update public.restaurant_settings set operation_mode = 'open';");
      expect(await placeOrder(order())).toEqual({ result: "total_changed", totalCents: 20300 });
      expect(await readOrder(token)).toMatchObject({ totalCents: 3500 });
    } finally {
      sql(`update public.restaurant_settings set operation_mode = 'open';
        update public.products set price_cents = 1500 where id = '${own.product}';`);
    }
  });
});

test("envio sem resposta: a chave acha o pedido com a loja fechada, e procurar não grava nada", async () => {
  const [request, lost] = [order(), order()];
  const [sent, during] = await Promise.all([
    placeOrder(request),
    vi.waitFor(async () => {
      const found = await findOrder(request.key);
      expect(found).not.toBeNull();
      return found;
    }, { timeout: 10_000, interval: 20 }),
  ]);
  const token = tokenOf(sent);
  expect(during).toBe(token);

  sql("update public.restaurant_settings set operation_mode = 'closed';");
  try {
    expect(await findOrder(request.key)).toBe(token);
    expect(await findOrder(lost.key)).toBeNull();
    expect(stored(lost.key)).toBe(0);
  } finally {
    sql("update public.restaurant_settings set operation_mode = 'open';");
  }
});

test("opção adulterada: preço de fora não vale, e a que não é do prato é recusada", async () => {
  const pick = (productId: string, quantity: number, seenTotalCents: number) => ({
    ...order(),
    seenTotalCents,
    items: [{ productId, quantity: 1, note: "", options: [{ optionId: option, quantity, priceCents: 0 }] }],
  });

  expect(await placeOrder(pick(own.product, 2, 2000))).toEqual({
    result: "total_changed",
    totalCents: 3400,
  });
  tokenOf(await placeOrder(pick(own.product, 2, 3400)));
  // Outra vez a mais que o permitido, e a opção de outro prato.
  for (const [productId, quantity] of [[own.product, 3], [own.stranger, 1]] as const) {
    expect(await placeOrder(pick(productId, quantity, 0))).toEqual({
      result: "refused",
      reason: "items",
      productIds: [productId],
    });
  }
  for (const quantity of [-1, 0, 0.5]) {
    expect(await placeOrder(pick(own.product, quantity, 0))).toEqual({ result: "invalid" });
  }
});

test("depois de 20 envios, nem o pedido certo entra; outro endereço segue", async () => {
  const answers = await Promise.all(
    Array.from({ length: 24 }, () => placeOrder({ ...order(), seenTotalCents: 0 })),
  );
  const count = (result: string) => answers.filter((each) => each.result === result).length;
  expect([count("total_changed"), count("limited")]).toEqual([20, 4]);

  const request = order();
  expect(await placeOrder(request)).toEqual({ result: "limited" });
  // O começo da lista é de quem pede: inventar um IP não zera a conta.
  const real = caller.ip;
  caller.ip = `203.0.113.9, ${real}`;
  expect(await placeOrder(request)).toEqual({ result: "limited" });
  expect(stored(request.key)).toBe(0);

  newIp();
  tokenOf(await placeOrder(request));
});

// Por último: lê o que todos os outros registraram.
test("o registro não leva nada do cliente, nem quando o banco falha", async () => {
  const request = order();
  request.items = [{ ...request.items[0], productId: randomUUID() }];
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:9");
  expect(await placeOrder(request)).toEqual({ result: "unavailable" });
  await expect(readOrder(tokens[0])).rejects.toThrow();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);

  // Controle: a falha foi registrada.
  expect(logged.length).toBeGreaterThan(0);
  const all = logged.join("\n");
  const secrets = { nome: [NAME], rua: [STREET], chave: [local.secretKey], phones, tokens, keys, ips };
  // Só o nome de cada um: a falha não pode mostrar o valor.
  const leaked = Object.entries(secrets).filter(([, values]) => values.some((each) => all.includes(each)));
  expect(leaked.map(([name]) => name)).toEqual([]);
});
