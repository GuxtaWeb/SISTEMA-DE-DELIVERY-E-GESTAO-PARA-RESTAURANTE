// create_order pela API (simultaneidade, permissões, preço adulterado) e a igualdade entre
// o que a loja calcula em TypeScript e o que o banco calcula em SQL, sobre as mesmas linhas.
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { quoteDelivery, normalizeNeighborhood } from "@/lib/calculations/delivery";
import { missingForMinimumCents } from "@/lib/calculations/order-totals";
import { getStoreStatus, isInShift } from "@/lib/calculations/store-hours";
import { priceCart, toCartLines } from "@/lib/cart/cart-lines";
import { plainText } from "@/lib/utils/plain-text";
import { toCatalog, type CatalogRows } from "@/services/db/catalog-rows";
import { toRestaurant } from "@/services/db/restaurant-rows";
import type { Cart, CartItem } from "@/types/cart";
import type { Json } from "@/types/database";
import {
  createAccount,
  deleteAccounts,
  local,
  serviceClient,
  sql,
  visitorClient,
} from "./local-supabase";

/* Igualdade: tudo dentro de `begin … rollback`, numa única ida ao psql por grupo. */

type Rows = CatalogRows & Parameters<typeof toRestaurant>[0];

/** As mesmas linhas que a loja lê, com os direitos do visitante. */
const READ_ROWS = `
  set local role anon;
  select jsonb_build_object(
    'categories', (select coalesce(jsonb_agg(t), '[]') from public.categories t),
    'products', (select coalesce(jsonb_agg(t), '[]') from public.products t),
    'optionGroups', (select coalesce(jsonb_agg(t), '[]') from public.product_option_groups t),
    'options', (select coalesce(jsonb_agg(t), '[]') from public.product_options t),
    'groupLinks', (select coalesce(jsonb_agg(t), '[]') from public.product_option_group_links t),
    'comboItems', (select coalesce(jsonb_agg(t), '[]') from public.combo_items t),
    'settings', (select to_jsonb(t) from (
      select id, is_demo, name, description, logo_path, logo_width, logo_height, phone, whatsapp, address, pickup_minutes, time_zone, operation_mode, city_cep_ranges,
        default_fee_cents, default_min_order_cents, accepts_pickup, payments, scheduling_enabled,
        scheduling_max_days, created_at
      from public.restaurant_settings) t),
    'hours', (select coalesce(jsonb_agg(t), '[]') from public.business_hours t),
    'zones', (select coalesce(jsonb_agg(t), '[]') from public.delivery_zones t));
  reset role;`;

/** Sem a demonstração, só o cenário do grupo. */
const CLEAR = `
  delete from public.featured_slides; delete from public.combo_items;
  delete from public.product_option_group_links; delete from public.products;
  delete from public.product_option_groups; delete from public.categories;
  delete from public.delivery_zones; delete from public.business_hours;
  update public.restaurant_settings set time_zone = 'America/Sao_Paulo', operation_mode = 'open',
    city_cep_ranges = '[{"from":"01000000","to":"09999999"}]', default_fee_cents = 900,
    default_min_order_cents = 0, accepts_pickup = true, payments = '{pix,cash,card}';`;

/** Cada `select` do cenário devolve uma linha de JSON, na ordem. */
function scenario(statements: string): unknown[] {
  return sql(`begin; ${CLEAR} ${statements} rollback;`)
    .split("\n")
    .map((line) => JSON.parse(line));
}

const literal = (value: unknown) => `$json$${JSON.stringify(value)}$json$::jsonb`;

const catalogAt = (rows: Rows, now: Date) =>
  toCatalog(rows, { supabaseUrl: local.url, now });

const request = (items: CartItem[], extra: object = {}) => ({
  key: randomUUID(),
  seen_total_cents: 0,
  name: "Pessoa de prova",
  phone: "11912345678",
  fulfillment: "delivery",
  payment: "cash",
  address: { cep: "01000000", street: "Rua", number: "1", neighborhood: "x" },
  items: items.map((item) => ({
    product_id: item.productId,
    quantity: item.quantity,
    options: item.options.map((option) => ({
      option_id: option.optionId,
      quantity: option.quantity,
    })),
  })),
  ...extra,
});

/** `price_order` para cada pedido, na ordem. */
const priceAll = (requests: object[], at: string) => `
  select jsonb_agg(private.price_order(r, '${at}') order by n)
  from jsonb_array_elements(${literal(requests)}) with ordinality as t (r, n);`;

type Priced = {
  result: "ok" | "refused";
  reason?: string;
  missing_cents?: number;
  subtotal_cents: number;
  discount_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
  lines: {
    unit_price_cents: number;
    unit_discount_cents: number;
    options: { name: string; kind: string; price_cents: number; quantity: number }[];
  }[];
};

const id = {
  category: randomUUID(),
  hiddenCategory: randomUUID(),
  burger: randomUUID(),
  juice: randomUUID(),
  pizza: randomUUID(),
  extras: randomUUID(),
  removals: randomUUID(),
  sizes: randomUUID(),
  bacon: randomUUID(),
  cheese: randomUUID(),
  off: randomUUID(),
  onion: randomUUID(),
  medium: randomUUID(),
  large: randomUUID(),
  zone: randomUUID(),
};

const PROMO = { start: "2030-03-06T21:00:00.000Z", end: "2030-03-07T02:00:00.000Z" };

const category = `insert into public.categories (id, slug, name, description, scene, is_active) values
  ('${id.category}', 'igualdade', 'Igualdade', 'x', 'brasa', true),
  ('${id.hiddenCategory}', 'igualdade-oculta', 'Oculta', 'x', 'brasa', false);`;

/** Lanche (promoção com início e fim), suco (só fim) e pizza (só início), com três grupos. */
const MENU = `${category}
  insert into public.products (id, category_id, slug, name, description, price_cents, promo_price_cents, promo_starts_at, promo_ends_at) values
    ('${id.burger}', '${id.category}', 'lanche', 'Lanche', 'x', 3333, 2777, '${PROMO.start}', '${PROMO.end}'),
    ('${id.juice}', '${id.category}', 'suco', 'Suco', 'x', 999, 500, null, '${PROMO.end}'),
    ('${id.pizza}', '${id.category}', 'pizza', 'Pizza', 'x', 4490, 3990, '${PROMO.start}', null);
  insert into public.product_option_groups (id, name, kind, min_select, max_select) values
    ('${id.extras}', 'Adicionais', 'extra', 0, 3), ('${id.removals}', 'Tirar', 'removal', 0, 1),
    ('${id.sizes}', 'Tamanho', 'size', 1, 1);
  insert into public.product_options (id, group_id, name, price_cents, max_quantity, is_available, sort_order) values
    ('${id.bacon}', '${id.extras}', 'Bacon', 601, 2, true, 1), ('${id.cheese}', '${id.extras}', 'Queijo', 450, 3, true, 0),
    ('${id.off}', '${id.extras}', 'Em falta', 100, 1, false, 2), ('${id.onion}', '${id.removals}', 'Sem cebola', 0, 1, true, 0),
    ('${id.medium}', '${id.sizes}', 'Média', 0, 1, true, 0), ('${id.large}', '${id.sizes}', 'Grande', 1400, 1, true, 1);
  insert into public.product_option_group_links (product_id, group_id, sort_order) values
    ('${id.burger}', '${id.removals}', 0), ('${id.burger}', '${id.extras}', 1), ('${id.pizza}', '${id.sizes}', 0);`;

const item = (
  productId: string,
  quantity = 1,
  options: [string, number][] = [],
): CartItem => ({
  productId,
  quantity,
  note: "",
  options: options.map(([optionId, quantity]) => ({ optionId, quantity })),
});

test("totais, desconto, taxa, mínimo e a virada da promoção", () => {
  const carts: Cart[] = [
    [item(id.burger, 3, [[id.bacon, 2], [id.onion, 1], [id.cheese, 1]])],
    [item(id.burger), item(id.juice, 20), item(id.pizza, 2, [[id.large, 1]])],
    [item(id.juice)],
  ];
  const instants = [-1, 0].flatMap((shift) => [
    new Date(Date.parse(PROMO.start) + shift),
    new Date(Date.parse(PROMO.end) + shift),
  ]);
  const requests = carts.map((cart) => request(cart));
  const [rows, ...answers] = scenario(`${MENU}
    insert into public.delivery_zones (id, name, fee_cents, min_order_cents) values ('${id.zone}', 'Perto', 777, 2500);
    update public.delivery_zones set cep_ranges = '[{"from":"01000000","to":"01000000"}]';
    ${READ_ROWS}
    ${instants.map((at) => priceAll(requests, at.toISOString())).join("")}`) as [Rows, ...Priced[][]];

  const { delivery } = toRestaurant(rows);
  const quote = quoteDelivery(delivery, { cep: "01000000", neighborhood: "x" });
  if (quote.status !== "served") throw new Error("o cenário não é atendido");

  const seen = new Set<string>();
  instants.forEach((at, moment) => {
    carts.forEach((cart, index) => {
      const lines = toCartLines(cart, catalogAt(rows, at).products);
      const totals = priceCart(lines, quote.feeCents);
      const missing = missingForMinimumCents(totals, quote.minOrderCents);
      const answer = answers[moment][index];
      const where = `${at.toISOString()} carrinho ${index}`;
      expect(lines.map(({ problem }) => problem), where).toEqual(cart.map(() => null));

      if (missing > 0) {
        expect(answer, where).toEqual({
          result: "refused",
          reason: "below_minimum",
          missing_cents: missing,
        });
        seen.add("mínimo");
        return;
      }
      expect(answer, where).toMatchObject({
        subtotal_cents: totals.subtotalCents,
        discount_cents: totals.discountCents,
        delivery_fee_cents: totals.deliveryFeeCents,
        total_cents: totals.totalCents,
      });
      expect(
        answer.lines.map((line) => ({
          price: line.unit_price_cents,
          discount: line.unit_discount_cents,
          options: line.options.map((o) => [o.name, o.kind, o.price_cents, o.quantity]),
        })),
        where,
      ).toEqual(
        lines.map(({ product, options }) => ({
          price: product.priceCents,
          discount: product.priceCents - (product.promoPriceCents ?? product.priceCents),
          options: options.map((o) => [o.name, o.kind, o.priceCents, o.quantity]),
        })),
      );
      seen.add(`desconto ${totals.discountCents}`);
    });
  });
  // O cenário passou mesmo pelo mínimo e por descontos diferentes.
  expect(seen.has("mínimo")).toBe(true);
  expect(seen.size).toBeGreaterThan(3);
});

test("disponibilidade de produtos e combos, e regras de opção", () => {
  const combo = Object.fromEntries(
    ["full", "soldOut", "hidden", "hiddenCategory", "empty", "cycleA", "cycleB", "nested", "nestedBad"]
      .map((name) => [name, randomUUID()]),
  );
  const other = { soldOut: randomUUID(), hidden: randomUUID(), inHidden: randomUUID() };
  const product = (productId: string, extra = "true, true, 'simple'", where = id.category) =>
    `('${productId}', '${where}', 'p-${productId}', 'P', 'x', 100, ${extra})`;
  const links = [
    [combo.full, id.juice], [combo.full, id.burger], [combo.soldOut, other.soldOut],
    [combo.hidden, other.hidden], [combo.hiddenCategory, other.inHidden],
    [combo.cycleA, combo.cycleB], [combo.cycleB, combo.cycleA],
    [combo.nested, combo.full], [combo.nestedBad, combo.soldOut],
  ];
  const ids = [id.burger, id.juice, id.pizza, ...Object.values(other), ...Object.values(combo), randomUUID()];

  // Todas as quantidades de 0 a 3 nas opções do lanche, e algumas da pizza.
  const counts = [0, 1, 2, 3];
  const pick = (entries: [string, number][]) => entries.filter(([, quantity]) => quantity > 0);
  const carts: CartItem[] = [
    ...counts.flatMap((bacon) => counts.flatMap((cheese) => counts.flatMap((onion) => [0, 1].map((off) =>
      item(id.burger, 1, pick([[id.bacon, bacon], [id.cheese, cheese], [id.onion, onion], [id.off, off]])),
    )))),
    ...counts.flatMap((medium) => counts.map((large) =>
      item(id.pizza, 1, pick([[id.medium, medium], [id.large, large]])),
    )),
    item(id.juice, 1, [[id.bacon, 1]]),
    item(id.burger, 1, [[id.medium, 1]]),
    item(id.burger, 1, [[randomUUID(), 1]]),
    ...ids.map((productId) => item(productId)),
  ];
  const requests = carts.map((cart) => request([cart], { fulfillment: "pickup", address: null }));
  const at = PROMO.start;

  const [rows, available, answers] = scenario(`${MENU}
    insert into public.products (id, category_id, slug, name, description, price_cents, is_active, is_available, kind) values
      ${product(other.soldOut, "true, false, 'simple'")}, ${product(other.hidden, "false, true, 'simple'")},
      ${product(other.inHidden, "true, true, 'simple'", id.hiddenCategory)},
      ${Object.values(combo).map((comboId) => product(comboId, "true, true, 'combo'")).join(",")};
    -- Ciclo e combo de combo, que o gatilho recusa: a disponibilidade tem de aguentá-los.
    alter table public.combo_items disable trigger combo_items_no_nested_combo;
    insert into public.combo_items (combo_id, product_id, quantity) values
      ${links.map(([parent, child]) => `('${parent}', '${child}', 1)`).join(",")};
    alter table public.combo_items enable trigger combo_items_no_nested_combo;
    ${READ_ROWS}
    select jsonb_agg(private.is_product_available(u) order by n)
      from unnest('{${ids.join(",")}}'::uuid[]) with ordinality as t (u, n);
    ${priceAll(requests, at)}`) as [Rows, boolean[], Priced[]];

  const { products } = catalogAt(rows, new Date(at));
  expect(available).toEqual(
    ids.map((productId) => products.find((p) => p.id === productId)?.isAvailable ?? false),
  );
  expect(new Set(available).size).toBe(2);

  const fits = carts.map((cart) => toCartLines([cart], products)[0]?.problem === null);
  expect(answers.map(({ result }) => result === "ok")).toEqual(fits);
  expect(new Set(fits).size).toBe(2);
  for (const answer of answers) {
    if (answer.result === "refused") expect(answer.reason).toBe("items");
  }
});

test("turnos, inclusive os que passam da meia-noite, em três fusos", () => {
  const shifts: [number, string, string][] = [
    [0, "11:00", "15:00"], [0, "18:00", "23:30"], // dois turnos no domingo
    [1, "22:00", "02:00"], // cruza a meia-noite
    [3, "00:00", "00:00"], // 24 horas
    [4, "19:30", "19:30"], // 24 horas a partir das 19h30
    [6, "20:00", "03:15"], // sábado para domingo
  ];
  const zones = ["America/Sao_Paulo", "America/Rio_Branco", "America/Noronha"];
  const offsets = [-3, -5, -2];
  // 3 a 9 de março de 2030: de domingo a sábado.
  const sunday = Date.parse("2030-03-03T00:00:00Z");
  const instantsFor = (offset: number) => {
    const local = (day: number, time: string) => {
      const [hours, minutes] = time.split(":").map(Number);
      return sunday + ((day * 24 + hours - offset) * 60 + minutes) * 60_000;
    };
    const half = Array.from({ length: 7 * 48 }, (_, i) => local(0, "00:00") + i * 1_800_000);
    const edges = shifts.flatMap(([day, opens, closes]) =>
      [local(day, opens), local(day, closes), local(day + 1, closes)].flatMap((t) => [t - 1, t, t + 59_999]),
    );
    return [...half, ...edges].map((t) => new Date(t).toISOString());
  };

  const answers = scenario(`
    update public.restaurant_settings set operation_mode = 'schedule';
    insert into public.business_hours (weekday, opens_at, closes_at) values
      ${shifts.map(([day, opens, closes]) => `(${day}, '${opens}', '${closes}')`).join(",")};
    ${zones.map((zone, index) => `
      update public.restaurant_settings set time_zone = '${zone}';
      ${READ_ROWS}
      ${["is_open", "is_in_shift"].map((rule) => `
        -- O horário marcado segue os turnos também com a loja em "sempre aberto".
        update public.restaurant_settings set operation_mode = '${rule === "is_open" ? "schedule" : "open"}';
        select jsonb_agg(private.${rule}(u::timestamptz) order by n)
          from jsonb_array_elements_text(${literal(instantsFor(offsets[index]))}) with ordinality as t (u, n);`).join("")}
      update public.restaurant_settings set operation_mode = 'schedule';`).join("")}
    ${["open", "closed"].map((mode) => `
      update public.restaurant_settings set operation_mode = '${mode}';
      select to_jsonb(private.is_open('${PROMO.start}'));`).join("")}`);

  zones.forEach((zone, index) => {
    const { operation } = toRestaurant(answers[index * 3] as Rows);
    expect(operation.timeZone).toBe(zone);
    const instants = instantsFor(offsets[index]);
    const expected = instants.map((at) => getStoreStatus(operation, new Date(at)).isOpen);
    const answer = answers[index * 3 + 1] as boolean[];
    expect(instants.filter((_, i) => answer[i] !== expected[i]), zone).toEqual([]);
    const inShift = answers[index * 3 + 2] as boolean[];
    expect(instants.filter((at, i) => inShift[i] !== isInShift(operation, new Date(at))), zone).toEqual([]);
    expect(inShift).toEqual(answer);
    expect(new Set(expected).size).toBe(2);
  });
  expect(answers.slice(-2)).toEqual([true, false]);
});

test("região: faixas sobrepostas, empate, limites e bairro escrito de vários jeitos", () => {
  const range = (from: string, to: string) => `{"from":"${from}","to":"${to}"}`;
  const zone = (name: string, ranges: string[], neighborhoods: string[], sort: number, extra = "null, null, true, '2030-01-01'") =>
    `'${name}', '[${ranges.join(",")}]', array[${neighborhoods.map((n) => `$n$${n}$n$`).join(",")}]::text[], ${sort}, ${extra}`;
  const ceps = [
    "00999999", "01000000", "01000499", "01000500", "01000600", "01000601", "01999999", "02000000",
    "02000050", "03000050", "04000000", "05000000", "09999999", "10000000",
  ];
  const names = [
    "Jardim São Paulo", "jd sao paulo", "JD. SÃO PAULO", "  Jardim   São-Paulo! ", "Pq. das Nações",
    "parque das nacoes", "Res Sol", "sta. Rita", "Santo Amaro", "Vl Nova", "Nova Vl", "D´Ávila", "D'Avila",
    "D Avila", "DAvila", "Vila^Nova", "Açaí", "acai", "São\u00a0José", "Inativo", "Repetido", "Centro", "", "!!!",
  ];
  const addresses = ceps.flatMap((cep) => names.map((neighborhood) => ({ cep, neighborhood })));

  // Nos empates, o id aponta para a região errada: só a ordem certa acerta.
  const [rows, answer, normalized] = scenario(`
    insert into public.delivery_zones (id, name, cep_ranges, neighborhoods, sort_order, fee_cents, min_order_cents, is_active, created_at) values
      ${[
        zone("Larga", [range("01000000", "01999999")], ["Jardim São Paulo", "Repetido"], 0),
        zone("Estreita", [range("01000000", "01000600")], ["Parque das Nações"], 5, "100, 200, true, '2030-01-01'"),
        zone("Inativa", [range("01000500", "01000500")], ["Inativo"], 0, "1, 1, false, '2030-01-01'"),
        zone("Empate depois", [range("02000000", "02000100")], ["D´Ávila", "Vl. Nova"], 2),
        zone("Empate antes", [range("02000000", "02000100")], ["Sta Rita", "Sto. Amaro", "Repetido"], 1),
        zone("Mais nova", [range("03000000", "03000100")], ["São José", "Açaí"], 3),
        zone("Mais antiga", [range("03000000", "03000100")], ["Residencial Sol", "Açaí", "Vila Nova"], 3, "0, 0, true, '2029-01-01'"),
      ].map((values, n) => `('00000000-0000-4000-8000-00000000000${n}', ${values})`).join(",")};
    ${READ_ROWS}
    select jsonb_agg(to_jsonb(z) order by n)
      from jsonb_array_elements(${literal(addresses)}) with ordinality as t (a, n)
      left join lateral private.find_zone(a ->> 'cep', a ->> 'neighborhood') as z on true;
    select jsonb_agg(private.normalize_neighborhood(u) order by n)
      from jsonb_array_elements_text(${literal(names)}) with ordinality as t (u, n);`) as [
    Rows,
    ({ id: string; name: string; fee_cents: number; min_order_cents: number } | null)[],
    string[],
  ];

  expect(normalized).toEqual(names.map(normalizeNeighborhood));
  const { delivery } = toRestaurant(rows);
  const expected = addresses.map((address) => {
    const quote = quoteDelivery(delivery, address);
    return quote.status === "served"
      ? { id: quote.zoneId, name: quote.zoneName, fee_cents: quote.feeCents, min_order_cents: quote.minOrderCents }
      : null;
  });
  expect(answer).toEqual(expected);
  // Todas as regiões ativas apareceram, e a inativa não.
  expect(new Set(expected.flatMap((quote) => quote?.name ?? [])).size).toBe(6);
});

test("plain_text é igual a plainText nas letras, acentos e sinais do texto latino", () => {
  // Latino até os acentos combinantes, latino adicional e pontuação.
  const codes = [[0x1, 0x36f], [0x1e00, 0x1eff], [0x2000, 0x206f]].flatMap(
    ([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i),
  );
  const typed = codes.map((code) => `a${String.fromCharCode(code)}b`);
  const [answer] = scenario(`
    select jsonb_agg(private.plain_text(u) order by n)
    from jsonb_array_elements_text(${literal(typed)}) with ordinality as t (u, n);`) as [string[]];

  expect(answer).toHaveLength(codes.length);
  const different = codes.filter((_, i) => answer[i] !== plainText(typed[i]));
  expect(different.map((code) => `U+${code.toString(16).padStart(4, "0")}`)).toEqual([]);
});

/* Pela API. Grava de verdade, e apaga pelo identificador tudo o que gravou. */

describe("create_order pela API", () => {
  const service = serviceClient();
  const own = { category: randomUUID(), product: randomUUID(), zone: randomUUID() };
  const slug = `pedido-${randomUUID()}`;
  const keys: string[] = [];
  const phones: string[] = [];
  let originalMode: string;

  const newPhone = () => {
    const phone = `119${String(randomInt(1e8)).padStart(8, "0")}`;
    phones.push(phone);
    return phone;
  };
  /** Dois produtos a 1500, mais 500 de entrega. */
  const order = (extra: { [key: string]: Json } = {}) => {
    const key = randomUUID();
    keys.push(key);
    return {
      key,
      seen_total_cents: 3500,
      name: "Pessoa de prova",
      phone: newPhone(),
      fulfillment: "delivery",
      payment: "cash",
      // CEP com faixa de largura zero: nenhuma região da demonstração é mais estreita.
      address: { cep: "01999998", street: "Rua de Prova", number: "1", neighborhood: "x" },
      items: [{ product_id: own.product, quantity: 2 }],
      ...extra,
    } satisfies Json;
  };
  const create = (request: Json) => service.rpc("create_order", { request });
  const setMode = (mode: string) =>
    sql(`update public.restaurant_settings set operation_mode = '${mode}';`);
  const stored = (key: string) =>
    JSON.parse(
      sql(`select coalesce(jsonb_agg(to_jsonb(o)), '[]') from public.orders o where idempotency_key = '${key}';`),
    );

  beforeAll(() => {
    originalMode = sql("select operation_mode from public.restaurant_settings;");
    sql(`begin;
      insert into public.categories (id, slug, name, description, scene)
        values ('${own.category}', '${slug}', 'Categoria de prova', 'Prova', 'brasa');
      insert into public.products (id, category_id, slug, name, description, price_cents)
        values ('${own.product}', '${own.category}', '${slug}', 'Prato de prova', 'Prova', 1500);
      insert into public.delivery_zones (id, name, cep_ranges, fee_cents, min_order_cents)
        values ('${own.zone}', 'Região de prova', '[{"from":"01999998","to":"01999998"}]', 500, 0);
      commit;`);
    setMode("open");
  });

  afterAll(async () => {
    const list = (values: string[]) => values.map((value) => `'${value}'`).join(",") || "null";
    try {
      setMode(originalMode);
      sql(`delete from public.orders where idempotency_key in (${list(keys)});
        delete from public.customers where phone in (${list(phones)});
        delete from public.delivery_zones where id = '${own.zone}';
        delete from public.products where id = '${own.product}';
        delete from public.categories where id = '${own.category}';`);
    } finally {
      await deleteAccounts();
    }
  });

  test("dez chamadas simultâneas com a mesma chave criam um pedido só", async () => {
    const burst = (request: Json) => Promise.all(Array.from({ length: 10 }, () => create(request)));
    // Abre antes as conexões: sem isto, as chamadas chegariam ao banco em fila.
    await burst(order());

    const request = order();
    const answers = await burst(request);

    expect(answers.filter(({ error }) => error)).toEqual([]);
    const data = answers.map((answer) => answer.data as { result: string; number: number; public_token: string });
    expect(data.filter(({ result }) => result === "created")).toHaveLength(1);
    expect(data.filter(({ result }) => result === "existing")).toHaveLength(9);
    expect(new Set(data.map(({ number, public_token }) => `${number} ${public_token}`)).size).toBe(1);
    expect(stored(request.key)).toHaveLength(1);
  });

  test("o mesmo telefone e endereço ao mesmo tempo: um cliente, um endereço", async () => {
    const phone = newPhone();
    const answers = await Promise.all([create(order({ phone })), create(order({ phone }))]);

    expect(answers.map(({ data }) => (data as { result: string }).result)).toEqual(["created", "created"]);
    expect(
      sql(`select count(distinct c.id) || ' ' || count(distinct a.id)
        from public.customers c join public.customer_addresses a on a.customer_id = c.id
        where c.phone = '${phone}';`),
    ).toBe("1 1");
  });

  test("com a loja já fechada, a mesma chave devolve o mesmo pedido", async () => {
    const request = order();
    const first = await create(request);
    setMode("closed");
    try {
      const again = await create(request);
      expect(again.data).toEqual({ ...(first.data as object), result: "existing" });
      expect((await create(order())).data).toEqual({ result: "refused", reason: "closed" });
    } finally {
      setMode("open");
    }
  });

  test("preço adulterado não tem efeito: grava o do banco", async () => {
    const request = order({
      price_cents: 1,
      total_cents: 1,
      subtotal_cents: 1,
      delivery_fee_cents: 0,
      items: [{ product_id: own.product, quantity: 2, unit_price_cents: 1, price_cents: 1 }],
    });
    expect((await create({ ...request, seen_total_cents: 1 })).data).toEqual({
      result: "total_changed",
      total_cents: 3500,
    });
    expect(stored(request.key)).toEqual([]);

    expect((await create(request)).data).toMatchObject({ result: "created" });
    expect(stored(request.key)).toMatchObject([
      { subtotal_cents: 3000, discount_cents: 0, delivery_fee_cents: 500, total_cents: 3500 },
    ]);
  });

  test("visitante, conta comum e administrador são recusados", async () => {
    const clients = [visitorClient(), await createAccount(), await createAccount("admin")];
    for (const client of clients) {
      const request = order();
      const { error } = await client.rpc("create_order", { request });
      expect(error?.code).toBe("42501");
      expect(stored(request.key)).toEqual([]);
    }
  });

  test("a chave secreta não grava direto na tabela", async () => {
    const key = randomUUID();
    keys.push(key);
    const { error } = await service.from("orders").insert({
      idempotency_key: key,
      customer_name: "Invasor",
      customer_phone: newPhone(),
      fulfillment: "pickup",
      subtotal_cents: 1,
      discount_cents: 0,
      delivery_fee_cents: 0,
      total_cents: 1,
      payment_method: "cash",
    });

    expect(error?.code).toBe("42501");
    expect(stored(key)).toEqual([]);
  });
});
