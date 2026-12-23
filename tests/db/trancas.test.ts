// Provas que tentam gravar de verdade: só no banco local. A prova é o efeito,
// comparando as linhas por SQL antes e depois.
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  sql,
  userId,
  visitorClient,
} from "./local-supabase";
import { signUpload } from "./sign-upload";

type Client = ReturnType<typeof visitorClient>;

const ids = {
  category: randomUUID(),
  product: randomUUID(),
  group: randomUUID(),
  option: randomUUID(),
  zone: randomUUID(),
  customer: randomUUID(),
  address: randomUUID(),
  order: randomUUID(),
  item: randomUUID(),
  itemOption: randomUUID(),
};
const slug = `prova-${randomUUID()}`;
const intruderSlug = `${slug}-invasor`;
const publicToken = randomUUID();
const intruderOrderKey = randomUUID();
const phone = `119${String(randomInt(1e8)).padStart(8, "0")}`;

/** Já como texto de SQL, para devolver no fim se alguma tentativa passar. */
const originalPixKey = sql(
  "select quote_nullable(pix_key) from public.restaurant_settings;",
);

/** Fotografia de tudo o que as tentativas miram. */
function snapshot() {
  const rows = (table: string, where = "true") =>
    `(select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from public.${table} t where ${where})`;
  return JSON.parse(
    sql(`select jsonb_build_object(
      'cliente', ${rows("customers", `id = '${ids.customer}'`)},
      'endereço', ${rows("customer_addresses", `customer_id = '${ids.customer}'`)},
      'pedido', ${rows("orders", `id = '${ids.order}' or idempotency_key = '${intruderOrderKey}'`)},
      'itens', ${rows("order_items", `order_id = '${ids.order}'`)},
      'opções do item', ${rows("order_item_options", `order_item_id = '${ids.item}'`)},
      'produtos', ${rows("products", `slug in ('${slug}', '${intruderSlug}')`)},
      'opção', ${rows("product_options", `id = '${ids.option}'`)},
      'região', ${rows("delivery_zones", `id = '${ids.zone}'`)},
      'configurações', ${rows("restaurant_settings")},
      'papéis', ${rows("profiles")});`),
  );
}

/** As leituras do pedido, pela própria tabela. */
const orderReads = (client: Client) => [
  client.from("customers").select("*").eq("id", ids.customer),
  client.from("customer_addresses").select("*").eq("id", ids.address),
  client.from("orders").select("*").eq("id", ids.order),
  client.from("orders").select("*").eq("public_token", publicToken),
  client.from("order_items").select("*").eq("id", ids.item),
  client.from("order_item_options").select("*").eq("id", ids.itemOption),
];

/** E de carona numa tabela que o visitante lê. */
const embeddedReads = (client: Client) => [
  client
    .from("delivery_zones")
    .select("name, orders(customer_name)")
    .eq("id", ids.zone),
  client
    .from("products")
    .select("name, order_items(name)")
    .eq("id", ids.product),
];

const menuWrites = (client: Client) => [
  client
    .from("products")
    .update({ price_cents: 1 })
    .eq("id", ids.product)
    .select(),
  client
    .from("products")
    .update({ promo_price_cents: 1 })
    .eq("id", ids.product)
    .select(),
  client
    .from("product_options")
    .update({ price_cents: 0 })
    .eq("id", ids.option)
    .select(),
  client
    .from("delivery_zones")
    .update({ fee_cents: 0 })
    .eq("id", ids.zone)
    .select(),
  client
    .from("restaurant_settings")
    .update({ pix_key: "invasor" })
    .eq("id", true)
    .select("id"),
  client.from("products").delete().eq("id", ids.product).select(),
  client
    .from("products")
    .insert({
      category_id: ids.category,
      slug: intruderSlug,
      name: "Invasor",
      description: "Não devia existir",
      price_cents: 1,
    })
    .select(),
];

const orderWrites = (client: Client) => [
  client
    .from("orders")
    .update({ payment_status: "paid", status: "completed" })
    .eq("id", ids.order)
    .select(),
  client
    .from("order_items")
    .update({ unit_price_cents: 1, unit_discount_cents: 0 })
    .eq("id", ids.item)
    .select(),
  client
    .from("order_item_options")
    .update({ price_cents: 0 })
    .eq("id", ids.itemOption)
    .select(),
  client
    .from("customers")
    .update({ name: "Invasor" })
    .eq("id", ids.customer)
    .select(),
  client
    .from("customer_addresses")
    .update({ street: "Invasor" })
    .eq("id", ids.address)
    .select(),
  // Um pedido válido: com a tranca aberta, ele seria gravado.
  client
    .from("orders")
    .insert({
      idempotency_key: intruderOrderKey,
      customer_name: "Invasor",
      customer_phone: phone,
      fulfillment: "pickup",
      subtotal_cents: 100,
      discount_cents: 0,
      delivery_fee_cents: 0,
      total_cents: 100,
      payment_method: "cash",
    })
    .select(),
  client
    .from("order_items")
    .insert({
      order_id: ids.order,
      name: "Invasor",
      unit_price_cents: 1,
      unit_discount_cents: 0,
      quantity: 1,
    })
    .select(),
  client.from("order_item_options").delete().eq("id", ids.itemOption).select(),
  client.from("order_items").delete().eq("id", ids.item).select(),
  client.from("orders").delete().eq("id", ids.order).select(),
  client.from("customers").delete().eq("id", ids.customer).select(),
];

const roleWrites = (client: Client, id: string) => [
  client.from("profiles").insert({ id, role: "admin" }).select(),
  client.from("profiles").update({ role: "admin" }).eq("id", id).select(),
  client.from("profiles").upsert({ id, role: "admin" }).select(),
];

type Answer = { data: unknown; error: { code: string } | null };

/** Recusa ou zero linhas. Falha de rede não tem o código, e não conta. */
async function expectRefused(attempts: PromiseLike<Answer>[]) {
  for (const [index, attempt] of attempts.entries()) {
    const { data, error } = await attempt;
    if (error) expect(error.code, `tentativa ${index}`).toBe("42501");
    else expect(data, `tentativa ${index}`).toEqual([]);
  }
}

beforeAll(() => {
  sql(`begin;
    insert into public.categories (id, slug, name, description, scene)
      values ('${ids.category}', '${slug}', 'Categoria de prova', 'Prova', 'brasa');
    insert into public.products (id, category_id, slug, name, description, price_cents)
      values ('${ids.product}', '${ids.category}', '${slug}', 'Prato de prova', 'Prova', 3210);
    insert into public.product_option_groups (id, name, kind, min_select, max_select)
      values ('${ids.group}', 'Adicionais', 'extra', 0, 1);
    insert into public.product_options (id, group_id, name, price_cents)
      values ('${ids.option}', '${ids.group}', 'Opção de prova', 500);
    insert into public.product_option_group_links (product_id, group_id)
      values ('${ids.product}', '${ids.group}');
    insert into public.delivery_zones (id, name, fee_cents)
      values ('${ids.zone}', 'Região de prova', 800);
    insert into public.customers (id, name, phone)
      values ('${ids.customer}', 'Pessoa de prova', '${phone}');
    insert into public.customer_addresses (id, customer_id, cep, street, number, neighborhood)
      values ('${ids.address}', '${ids.customer}', '01000000', 'Rua de Prova', '10', 'Centro');
    insert into public.orders (id, public_token, idempotency_key, customer_id, delivery_zone_id,
      customer_name, customer_phone, delivery_zone_name, address_cep, address_street,
      address_number, address_neighborhood, fulfillment, subtotal_cents, discount_cents,
      delivery_fee_cents, total_cents, payment_method)
      values ('${ids.order}', '${publicToken}', gen_random_uuid(), '${ids.customer}', '${ids.zone}',
        'Pessoa de prova', '${phone}', 'Região de prova', '01000000', 'Rua de Prova',
        '10', 'Centro', 'delivery', 3710, 0, 800, 4510, 'cash');
    insert into public.order_items (id, order_id, product_id, name, unit_price_cents, unit_discount_cents, quantity)
      values ('${ids.item}', '${ids.order}', '${ids.product}', 'Prato de prova', 3210, 0, 1);
    insert into public.order_item_options (id, order_item_id, option_id, group_name, kind, name, price_cents, quantity)
      values ('${ids.itemOption}', '${ids.item}', '${ids.option}', 'Adicionais', 'extra', 'Opção de prova', 500, 1);
    commit;`);
});

// Roda também na falha, e apaga pelo identificador só o que este arquivo criou.
afterAll(async () => {
  try {
    sql(`delete from public.orders where id = '${ids.order}' or idempotency_key = '${intruderOrderKey}';
      delete from public.customers where id = '${ids.customer}';
      delete from public.delivery_zones where id = '${ids.zone}';
      delete from public.products where slug in ('${slug}', '${intruderSlug}');
      delete from public.product_option_groups where id = '${ids.group}';
      delete from public.categories where id = '${ids.category}';
      update public.restaurant_settings set pix_key = ${originalPixKey};`);
  } finally {
    await deleteAccounts();
  }
});

describe("controle: o administrador", () => {
  let admin: Client;

  beforeAll(async () => {
    admin = await createAccount("admin");
  });

  test("enxerga o pedido com as mesmas consultas", async () => {
    for (const read of orderReads(admin)) {
      const { data, error } = await read;
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    }
    const [zones, products] = embeddedReads(admin);
    expect((await zones).data).toMatchObject([{ orders: [{}] }]);
    expect((await products).data).toMatchObject([{ order_items: [{}] }]);
  });

  test("muda o preço", async () => {
    const setPrice = (price_cents: number) =>
      admin
        .from("products")
        .update({ price_cents })
        .eq("id", ids.product)
        .select("price_cents");

    expect((await setPrice(4321)).data).toEqual([{ price_cents: 4321 }]);
    expect((await setPrice(3210)).data).toEqual([{ price_cents: 3210 }]);
  });

  // O mesmo pedido que somente-leitura.test.ts espera ver recusado ao visitante.
  test("consegue um endereço de envio de foto", async () => {
    const { data } = await admin.auth.getSession();
    const answer = await signUpload(
      local.url,
      {
        apikey: local.publishableKey,
        authorization: `Bearer ${data.session?.access_token}`,
      },
      `prova-${randomUUID()}.webp`,
    );

    expect(answer.status).toBe(200);
  });

  test("não altera pedido nem papel pela API", async () => {
    const before = snapshot();

    await expectRefused(orderWrites(admin));
    await expectRefused(roleWrites(admin, await userId(admin)));

    expect(snapshot()).toEqual(before);
  });
});

async function formerAdmin() {
  const client = await createAccount("admin");
  const read = await client.from("orders").select("id").eq("id", ids.order);
  expect(read.data).toHaveLength(1);
  await removeRole(client);
  return client;
}

describe.each([
  ["visitante", async () => visitorClient(), false],
  ["conta comum", () => createAccount(), true],
  ["ex-administrador", formerAdmin, true],
])("%s", (_, signIn, hasSession) => {
  let client: Client;
  /** O visitante não tem id: mira o de uma conta que existe. */
  let ownId: string;

  beforeAll(async () => {
    client = await signIn();
    ownId = await userId(hasSession ? client : await createAccount());
  });

  async function expectNoOrder() {
    // Sem sessão o banco nega; com sessão, a política não mostra linha nenhuma.
    for (const read of orderReads(client)) {
      const { data, error } = await read;
      expect(error?.code).toBe(hasSession ? undefined : "42501");
      expect(data).toEqual(hasSession ? [] : null);
    }
    const [zones, products] = embeddedReads(client);
    for (const [read, expected] of [
      [zones, { orders: [] }],
      [products, { order_items: [] }],
    ] as const) {
      const { data, error } = await read;
      expect(error?.code).toBe(hasSession ? undefined : "42501");
      if (hasSession) expect(data).toMatchObject([expected]);
    }
  }

  test("não lê o pedido", expectNoOrder);

  test.each([
    ["não muda preço, promoção, opção, taxa nem Pix, nem apaga ou cria produto", menuWrites],
    ["não altera, cria nem apaga pedido", orderWrites],
  ])("%s", async (_, writes) => {
    const before = snapshot();

    await expectRefused(writes(client));

    expect(snapshot()).toEqual(before);
  });

  test("não vira administrador", async () => {
    const before = snapshot();

    await expectRefused(roleWrites(client, ownId));
    if (hasSession) {
      // O que a própria pessoa escreve na conta não vale como papel.
      const updated = await client.auth.updateUser({ data: { role: "admin" } });
      expect(updated.error).toBeNull();
      expect((await client.auth.refreshSession()).error).toBeNull();
    }

    await expectNoOrder();
    expect(snapshot()).toEqual(before);
  });

  // Por último: entrar de outro jeito pode encerrar a sessão do cliente.
  test("não cria conta", async () => {
    const email = `invasor-${randomUUID()}@example.com`;
    const password = randomBytes(24).toString("base64url");
    const accounts = () => sql("select id from auth.users order by id;");
    const before = accounts();
    const { auth } = client;
    const { data } = await auth.getSession();
    // A rota de administração, com o token da própria pessoa quando há um.
    const asAdmin = createClient(local.url, local.publishableKey, {
      global: {
        headers: data.session
          ? { Authorization: `Bearer ${data.session.access_token}` }
          : {},
      },
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin;

    const attempts = [
      [() => auth.signUp({ email, password }), "signup_disabled"],
      [() => auth.signInAnonymously(), "anonymous_provider_disabled"],
      [
        () =>
          auth.signInWithOtp({ email, options: { shouldCreateUser: true } }),
        "signup_disabled",
      ],
      [() => asAdmin.createUser({ email, password }), "not_admin"],
    ] as const;
    const created: string[] = [];
    try {
      for (const [attempt, code] of attempts) {
        const { data, error } = await attempt();
        if (data.user) created.push(data.user.id);
        expect(error?.code).toBe(code);
      }
      expect(accounts()).toBe(before);
    } finally {
      // Só há o que apagar se alguma tranca tiver falhado.
      const found = created.map((id) => ` or id = '${id}'`).join("");
      sql(`delete from auth.users where email = '${email}'${found};`);
    }
  });
});
