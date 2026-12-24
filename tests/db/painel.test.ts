// As funções do painel pela API (quem pode, tudo ou nada, gravações ao mesmo tempo) e o que o
// banco recusa sozinho. Só no banco local, e no fim ele volta a ser como estava.
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { normalizePixKey } from "@/lib/pix/key";
import {
  createAccount,
  deleteAccounts,
  removeRole,
  sql,
  visitorClient,
} from "./local-supabase";

type Client = ReturnType<typeof visitorClient>;

const run = `painel-${randomUUID()}`;
const ids = {
  categories: [randomUUID(), randomUUID(), randomUUID(), randomUUID()],
  product: randomUUID(),
  items: [randomUUID(), randomUUID()],
  groups: [randomUUID(), randomUUID()],
  options: [randomUUID(), randomUUID()],
};

/** O que já existia, para devolver no fim. */
const original = {
  hours: sql("select coalesce(jsonb_agg(t), '[]') from public.business_hours t;"),
  settings: sql("select to_jsonb(t) from public.restaurant_settings t;"),
};

beforeAll(() => {
  sql(`begin;
    insert into public.categories (id, slug, name, description, scene) values
      ${ids.categories.map((id, i) => `('${id}', '${run}-${i}', 'Prova ${i}', 'x', 'brasa')`).join(",")};
    insert into public.products (id, category_id, slug, name, description, price_cents) values
      ${[ids.product, ...ids.items].map((id, i) => `('${id}', '${ids.categories[0]}', '${run}-p${i}', 'Prova', 'x', 1000)`).join(",")};
    insert into public.product_option_groups (id, name, kind, min_select, max_select) values
      ('${ids.groups[0]}', '${run}', 'extra', 0, 3), ('${ids.groups[1]}', '${run}', 'extra', 0, 3);
    insert into public.product_options (id, group_id, name, price_cents) values
      ('${ids.options[0]}', '${ids.groups[0]}', 'Do primeiro', 100),
      ('${ids.options[1]}', '${ids.groups[1]}', 'Do segundo', 200);
    commit;`);
});

afterAll(async () => {
  try {
    sql(`begin;
      delete from public.combo_items where combo_id in (select id from public.products where slug like '${run}%');
      delete from public.products where slug like '${run}%';
      delete from public.product_option_groups where name like '${run}%';
      delete from public.categories where slug like '${run}%';
      delete from public.business_hours;
      insert into public.business_hours
        select * from jsonb_populate_recordset(null::public.business_hours, $json$${original.hours}$json$);
      update public.restaurant_settings set (name, description, logo_path, logo_width, logo_height) =
        (select name, description, logo_path, logo_width, logo_height
          from jsonb_populate_record(null::public.restaurant_settings, $json$${original.settings}$json$));
      commit;`);
  } finally {
    await deleteAccounts();
  }
});

/** Fotografia de tudo o que as funções gravam. */
const snapshot = () =>
  sql(`select jsonb_build_object(${[
    "categories",
    "products",
    "product_option_groups",
    "product_options",
    "product_option_group_links",
    "combo_items",
    "business_hours",
    "delivery_zones",
    "featured_slides",
  ]
    .map((table) => `'${table}', (select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from public.${table} t)`)
    .join(",")});`);

const fields = (extra: object = {}) => ({
  category_id: ids.categories[0],
  slug: `${run}-novo`,
  name: "Prova nova",
  description: "Prova",
  image_path: null,
  image_width: null,
  image_height: null,
  is_active: true,
  is_available: true,
  is_featured: false,
  is_best_seller: false,
  scene: null,
  price_cents: 2000,
  promo_price_cents: null,
  promo_starts_at: null,
  promo_ends_at: null,
  badge: null,
  ...extra,
});

const option = (extra: object = {}) => ({
  name: "Opção",
  price_cents: 100,
  max_quantity: 1,
  is_available: true,
  image_path: null,
  image_width: null,
  image_height: null,
  ...extra,
});

const group = (extra: object = {}) => ({
  name: `${run}-grupo`,
  kind: "extra",
  min_select: 0,
  max_select: 3,
  options: [option()],
  ...extra,
});

/** As cinco, com cadastros que seriam gravados se a tranca estivesse aberta. */
const writes = (client: Client) => [
  client.rpc("save_product", { product: fields({ group_ids: [ids.groups[0]] }) }),
  client.rpc("save_option_group", { option_group: group() }),
  client.rpc("save_combo", {
    combo: fields({ slug: `${run}-combo`, items: [{ product_id: ids.product, quantity: 1 }] }),
  }),
  client.rpc("save_business_hours", { shifts: [] }),
  client.rpc("save_sort_order", { target: "categories", ids: [...ids.categories].reverse() }),
];

async function ok<T>(request: PromiseLike<{ data: T; error: unknown }>) {
  const { data, error } = await request;
  expect(error).toBeNull();
  return data;
}

async function formerAdmin() {
  const client = await createAccount("admin");
  await removeRole(client);
  return client;
}

test.each([
  ["visitante", async () => visitorClient()],
  ["conta comum", () => createAccount()],
  ["ex-administrador com a sessão aberta", formerAdmin],
])("%s não grava por nenhuma das cinco", async (_, signIn) => {
  const client = await signIn();
  const before = snapshot();

  for (const [index, write] of writes(client).entries()) {
    const { error } = await write;
    expect(error?.code, `função ${index}`).toBe("42501");
  }

  expect(snapshot()).toBe(before);
});

describe("administrador", () => {
  let admin: Client;

  beforeAll(async () => {
    admin = await createAccount("admin");
  });

  const readProduct = (id: string) =>
    ok(
      admin
        .from("products")
        .select(
          "name, price_cents, kind, product_option_group_links(group_id, sort_order), combo_items!combo_items_combo_id_fkey(product_id, quantity, sort_order)",
        )
        .eq("id", id)
        .single(),
    ).then((row) => ({
      ...row!,
      product_option_group_links: row!.product_option_group_links.toSorted((a, b) => a.sort_order - b.sort_order),
      combo_items: row!.combo_items.toSorted((a, b) => a.sort_order - b.sort_order),
    }));

  const readGroup = (id: string) =>
    ok(
      admin
        .from("product_options")
        .select("id, name, price_cents")
        .eq("group_id", id)
        .order("sort_order"),
    );

  const readWeek = async () => {
    const rows = await ok(
      admin.from("business_hours").select("weekday, opens_at, closes_at").order("weekday").order("opens_at"),
    );
    return rows!.map((row) => `${row.weekday} ${row.opens_at} ${row.closes_at}`);
  };

  test("grava e relê produto, grupo, combo, semana e ordem", async () => {
    const groupId = await ok(admin.rpc("save_option_group", { option_group: group() }));
    expect(await readGroup(groupId!)).toMatchObject([{ name: "Opção" }]);

    const productId = await ok(
      admin.rpc("save_product", { product: fields({ group_ids: [ids.groups[1], groupId] }) }),
    );
    expect(await readProduct(productId!)).toMatchObject({
      kind: "simple",
      product_option_group_links: [{ group_id: ids.groups[1] }, { group_id: groupId }],
    });

    const items = [
      { product_id: ids.items[1], quantity: 2 },
      { product_id: ids.items[0], quantity: 1 },
    ];
    const comboId = await ok(admin.rpc("save_combo", { combo: fields({ slug: `${run}-combo`, items }) }));
    expect(await readProduct(comboId!)).toMatchObject({ kind: "combo", combo_items: items });

    await ok(admin.rpc("save_business_hours", { shifts: [{ weekday: 2, opens_at: "18:00", closes_at: "02:00" }] }));
    expect(await readWeek()).toEqual(["2 18:00:00 02:00:00"]);

    const order = [ids.categories[2], ids.categories[0], ids.categories[1]];
    await ok(admin.rpc("save_sort_order", { target: "categories", ids: order }));
    const sorted = await ok(admin.from("categories").select("id").in("id", order).order("sort_order"));
    expect(sorted!.map(({ id }) => id)).toEqual(order);
  });

  test("falha no meio não grava nada", async () => {
    const before = snapshot();
    const attempts = [
      // O produto já teria sido gravado quando o segundo vínculo falha.
      admin.rpc("save_product", {
        product: fields({ id: ids.product, slug: `${run}-p0`, group_ids: [ids.groups[0], randomUUID()] }),
      }),
      admin.rpc("save_combo", {
        combo: fields({
          slug: `${run}-meio`,
          items: [
            { product_id: ids.items[0], quantity: 1 },
            { product_id: randomUUID(), quantity: 1 },
          ],
        }),
      }),
      admin.rpc("save_option_group", {
        option_group: group({ id: ids.groups[0], options: [option(), option({ price_cents: -1 })] }),
      }),
      admin.rpc("save_business_hours", {
        shifts: [
          { weekday: 1, opens_at: "10:00", closes_at: "14:00" },
          { weekday: 1, opens_at: "13:00", closes_at: "15:00" },
        ],
      }),
      admin.rpc("save_sort_order", { target: "categories", ids: [ids.categories[3], randomUUID()] }),
    ];
    const codes = [];
    for (const attempt of attempts) codes.push((await attempt).error?.code);

    expect(codes).toEqual(["23503", "23503", "23514", "23P01", "P0002"]);
    expect(snapshot()).toBe(before);
  });

  test("id de opção de outro grupo não muda nenhum dos dois", async () => {
    const before = snapshot();

    const { error } = await admin.rpc("save_option_group", {
      option_group: group({
        id: ids.groups[0],
        options: [option({ id: ids.options[1], name: "Tomada" })],
      }),
    });

    expect(error?.code).toBe("P0002");
    expect(snapshot()).toBe(before);
  });

  test("o visitante lê nome, descrição e logotipo, e não o tipo da chave Pix", async () => {
    const brand = {
      name: "Loja de Prova",
      description: "Comida boa",
      logo_path: "marca/logo.webp",
      logo_width: 320,
      logo_height: 80,
    };
    await ok(admin.from("restaurant_settings").update(brand).eq("id", true));

    const visitor = visitorClient();
    const read = await visitor
      .from("restaurant_settings")
      .select("name, description, logo_path, logo_width, logo_height")
      .single();
    expect(read.data).toEqual(brand);
    const denied = await visitor.from("restaurant_settings").select("pix_key_type");
    expect(denied.error?.code).toBe("42501");
  });

  const rounds = [0, 1, 2, 3, 4];

  test("duas semanas gravadas ao mesmo tempo não se misturam", async () => {
    const weeks = ["11:00", "18:00"].map((opens_at) =>
      [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens_at, closes_at: "23:00" })),
    );
    const expected = weeks.map((week) => week.map((s) => `${s.weekday} ${s.opens_at}:00 ${s.closes_at}:00`));
    for (const round of rounds) {
      // Partindo de vazio não há linha antiga para uma esperar a outra.
      if (round % 2 === 0) await ok(admin.rpc("save_business_hours", { shifts: [] }));
      await Promise.all(weeks.map((shifts) => ok(admin.rpc("save_business_hours", { shifts }))));
      expect(expected).toContainEqual(await readWeek());
    }
  });

  test("o mesmo produto, combo e grupo gravados ao mesmo tempo ficam inteiros", async () => {
    const comboId = await ok(
      admin.rpc("save_combo", {
        combo: fields({ slug: `${run}-junto`, items: [{ product_id: ids.items[0], quantity: 1 }] }),
      }),
    );
    const products = [
      { name: "A", price_cents: 1100, groups: [ids.groups[0]] },
      { name: "B", price_cents: 1200, groups: [ids.groups[1], ids.groups[0]] },
    ];
    const combos = [
      { name: "A", items: [{ product_id: ids.items[0], quantity: 1 }] },
      { name: "B", items: [{ product_id: ids.items[1], quantity: 2 }, { product_id: ids.items[0], quantity: 3 }] },
    ];
    const groups = [["A1", "A2"], ["B1", "B2", "B3"]];
    for (let round = 0; round < rounds.length; round++) {
      await Promise.all([
        ...products.map(({ groups: group_ids, ...changes }) =>
          ok(
            admin.rpc("save_product", {
              product: fields({ ...changes, id: ids.product, slug: `${run}-p0`, group_ids }),
            }),
          ),
        ),
        ...combos.map((changes) =>
          ok(admin.rpc("save_combo", { combo: fields({ ...changes, id: comboId, slug: `${run}-junto` }) })),
        ),
        ...groups.map((names) =>
          ok(
            admin.rpc("save_option_group", {
              option_group: group({ id: ids.groups[1], options: names.map((name) => option({ name })) }),
            }),
          ),
        ),
      ]);

      const product = await readProduct(ids.product);
      const winner = products.find(({ name }) => name === product.name)!;
      expect(product.price_cents).toBe(winner.price_cents);
      expect(product.product_option_group_links.map((l) => l.group_id)).toEqual(winner.groups);

      const combo = await readProduct(comboId!);
      expect(combo.combo_items).toMatchObject(combos.find(({ name }) => name === combo.name)!.items);

      const options = await readGroup(ids.groups[1]);
      expect(groups).toContainEqual(options!.map(({ name }) => name));
    }
  });

  test("duas ordenações ao mesmo tempo terminam sem erro e sem mistura", async () => {
    const orders = [[...ids.categories], [...ids.categories].reverse()];
    for (let round = 0; round < rounds.length; round++) {
      await Promise.all(orders.map((order) => ok(admin.rpc("save_sort_order", { target: "categories", ids: order }))));
      const sorted = await ok(admin.from("categories").select("id").in("id", ids.categories).order("sort_order"));
      expect(orders).toContainEqual(sorted!.map(({ id }) => id));
    }
  });
});

/** Uma sessão do psql que fica aberta, para duas transações se cruzarem de propósito. */
function session() {
  const child = spawn(
    "docker",
    "exec -i supabase_db_delivery-restaurante psql -U postgres -d postgres -qAt -v ON_ERROR_STOP=1".split(" "),
  );
  let output = "";
  let errors = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (errors += chunk));
  const closed = new Promise<{ status: number | null; errors: string }>((resolve) =>
    child.on("close", (status) => resolve({ status, errors })),
  );
  return {
    send: (text: string) => child.stdin.write(`${text}\n`),
    end: (text = "") => {
      child.stdin.end(`${text}\n`);
      return closed;
    },
    printed: (mark: string) => expect.poll(() => output, { timeout: 15_000 }).toContain(mark),
  };
}

describe("combo dentro de combo, com duas transações ao mesmo tempo", () => {
  const item = (combo: string, product: string) =>
    `insert into public.combo_items (combo_id, product_id, quantity) values ('${combo}', '${product}', 1);`;
  const toCombo = (product: string) => `update public.products set kind = 'combo' where id = '${product}';`;

  test.each(["o item entra primeiro", "a mudança de tipo entra primeiro"])("%s", async (which) => {
    const [combo, product] = [randomUUID(), randomUUID()];
    sql(`insert into public.products (id, category_id, slug, name, description, price_cents, kind) values
      ('${combo}', '${ids.categories[0]}', '${run}-${combo}', 'x', 'x', 100, 'combo'),
      ('${product}', '${ids.categories[0]}', '${run}-${product}', 'x', 'x', 100, 'simple');`);
    const itemFirst = which === "o item entra primeiro";
    const [first, second] = itemFirst
      ? [item(combo, product), toCombo(product)]
      : [toCombo(product), item(combo, product)];

    const holder = session();
    holder.send(`begin; ${first} select 'travado';`);
    await holder.printed("travado");
    const waiter = session();
    const answer = waiter.end(`set application_name = '${run}'; ${second}`);
    await expect
      .poll(
        () => sql(`select count(*) from pg_stat_activity where application_name = '${run}' and wait_event_type = 'Lock';`),
        { timeout: 15_000 },
      )
      .toBe("1");

    expect((await holder.end("commit;")).status).toBe(0);
    const refused = await answer;
    expect(refused.status).not.toBe(0);
    expect(refused.errors).toContain(itemFirst ? "não pode virar combo" : "não pode ser item de outro combo");
  });
});

describe("chave Pix: o banco e normalizePixKey", () => {
  const kinds = ["cpf", "cnpj", "phone", "email", "random"] as const;

  /** Fecha os dois verificadores, para ter documentos certos à vontade. */
  function withDigits(base: string, maxWeight: number) {
    let text = base;
    for (let digit = 0; digit < 2; digit++) {
      let sum = 0;
      for (let index = 0; index < text.length; index++) {
        sum += (text.charCodeAt(index) - 48) * (((text.length - 1 - index) % (maxWeight - 1)) + 2);
      }
      text += sum % 11 < 2 ? 0 : 11 - (sum % 11);
    }
    return text;
  }

  /** Sorteio que se repete igual em toda execução. */
  const sample = (alphabet: string, size: number, seed: number) =>
    [...createHash("sha256").update(`${seed}`).digest().subarray(0, size)]
      .map((byte) => alphabet[byte % alphabet.length])
      .join("");
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
  const letters = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  const canonical = {
    cpf: ["12345678909", "52998224725", "11900000083", ...seeds.map((s) => withDigits(sample("0123456789", 9, s), 11))],
    cnpj: ["11222333000181", "12ABC34501DE35", ...seeds.map((s) => withDigits(sample(letters, 12, s), 9))],
    phone: ["+5511900000083", "+5521987654321", "+5599912345678"],
    email: ["loja@exemplo.com.br", "a.b+c@x-y.co", "!#$%&'*+/=?^_`{|}~-@a.b", `${"a".repeat(65)}@exemplo.com`],
    random: ["123e4567-e89b-42d3-a456-426614174000", "00000000-0000-0000-0000-000000000000"],
  };

  /** Jeitos errados ou não canônicos de escrever as de cima. */
  const others = [
    ...Object.values(canonical)
      .flat()
      .flatMap((key) => [
        key.toUpperCase(), key.toLowerCase(), ` ${key}`, `${key} `, `${key}\n`, `${key}.`, `+${key}`,
        key.slice(1), `${key}0`, key.slice(0, -1) + ((Number(key.at(-1)) + 1) % 10),
      ]),
    "123.456.789-09", "11.222.333/0001-81", "(11) 90000-0083", "11 90000-0083", "5511900000083", "+551133334444",
    "+5501900000083", "+5411900000083", "11111111111", "00000000000000", "11111111111111", "loja@exemplo",
    "loja@@exemplo.com", "lojá@exemplo.com", `${"a".repeat(66)}@exemplo.com`, "１２３４５６７８９０９", "abc", "-", "x y",
  ];

  const keys = [...new Set([...Object.values(canonical).flat(), ...others])];

  let accepted: Map<string, string[]>;

  beforeAll(() => {
    const rows = JSON.parse(
      sql(`select jsonb_agg(jsonb_build_array(k.key, (
          select coalesce(jsonb_agg(t.kind), '[]') from unnest(enum_range(null::public.pix_key_type)) as t (kind)
          where private.is_pix_key(t.kind, k.key))))
        from jsonb_array_elements_text($json$${JSON.stringify(keys)}$json$) as k (key);`),
    ) as [string, string[]][];
    accepted = new Map(rows);
  });

  test("toda chave que o banco aceita já está como a loja a lê", () => {
    expect(accepted.size).toBe(keys.length);
    const taken = keys.filter((key) => accepted.get(key)!.length > 0);
    expect(taken.length).toBeGreaterThan(80);
    expect(taken.length).toBeGreaterThanOrEqual(new Set(Object.values(canonical).flat()).size);
    for (const key of taken) expect(normalizePixKey(key), JSON.stringify(key)).toBe(key);
  });

  test.each(kinds)("a canônica de %s só entra no tipo dela", (kind) => {
    for (const key of canonical[kind]) {
      expect(normalizePixKey(key), key).toBe(key);
      expect(accepted.get(key), key).toEqual([kind]);
    }
  });
});
