import { beforeEach, expect, test } from "vitest";
import { readStoreSetup } from "./store-setup";

type Row = Record<string, unknown>;

/** Um banco de mentira que aplica os filtros, como o de verdade. */
const tables: Record<string, Row[]> = {};
let failing: string | null = null;

const read = (row: Row, path: string) =>
  path.split(".").reduce<unknown>((value, key) => (value as Row)?.[key], row);

function from(table: string) {
  let rows = [...tables[table]];
  const answer = () =>
    failing === table
      ? { data: null, error: { code: "57014", message: "segredo" } }
      : { data: rows, error: null };
  const query = {
    select: () => query,
    eq: (path: string, value: unknown) => {
      rows = rows.filter((row) => read(row, path) === value);
      return query;
    },
    order: (key: string) => {
      rows.sort((a, b) => Number(b[key]) - Number(a[key]));
      return query;
    },
    limit: (count: number) => {
      rows = rows.slice(0, count);
      return query;
    },
    single: async () => {
      const { data, error } = answer();
      return { data: data && data[0], error };
    },
    then: (done: (value: unknown) => void) => done(answer()),
  };
  return query;
}

const missing = async () =>
  (await readStoreSetup({ from } as never)).flatMap(
    ({ missing }) => missing?.what ?? [],
  );

beforeEach(() => {
  failing = null;
  tables.restaurant_settings = [
    {
      id: true,
      name: "Cantina",
      phone: "1133334444",
      address: "Rua das Flores, 10",
      accepts_pickup: true,
      payments: ["cash", "card"],
      city_cep_ranges: [],
      default_fee_cents: 0,
      default_min_order_cents: 0,
    },
  ];
  tables.categories = [{ is_active: false }, { is_active: true }];
  tables.products = [
    { id: "1", is_active: false, categories: { is_active: true } },
    { id: "2", is_active: true, categories: { is_active: true } },
  ];
  tables.business_hours = [{ id: "1" }];
  tables.delivery_zones = [];
});

test("cadastro completo", async () => {
  expect(await missing()).toEqual([]);
});

test("banco recém-criado: só o pagamento já nasce pronto", async () => {
  Object.assign(tables.restaurant_settings[0], {
    name: null,
    phone: null,
    address: null,
  });
  tables.categories = [];
  tables.products = [];
  tables.business_hours = [];

  expect(await missing()).toEqual([
    "o nome e o telefone",
    "uma categoria e um produto",
    "os horários de funcionamento",
    "o endereço",
  ]);
});

test("produto em categoria escondida não conta, mesmo ativo", async () => {
  tables.products = [
    { id: "2", is_active: true, categories: { is_active: false } },
  ];
  expect(await missing()).toEqual(["um produto que apareça no cardápio"]);

  tables.categories = [{ is_active: false }];
  expect(await missing()).toEqual(["uma categoria que apareça no cardápio"]);
});

test("região só com bairros depende dos CEPs da cidade", async () => {
  const [settings] = tables.restaurant_settings;
  settings.accepts_pickup = false;
  tables.delivery_zones = [
    {
      id: "z1",
      name: "Centro",
      neighborhoods: ["Centro"],
      cep_ranges: [],
      is_active: true,
      sort_order: 0,
    },
  ];
  expect(await missing()).toEqual(["os CEPs da cidade"]);

  settings.city_cep_ranges = [{ from: "12345000", to: "12345999" }];
  expect(await missing()).toEqual([]);
});

test.each([
  "restaurant_settings",
  "categories",
  "products",
  "business_hours",
  "delivery_zones",
])("falha em %s lança, só com o código", async (table) => {
  failing = table;
  await expect(missing()).rejects.toMatchObject({
    message: "Não deu para ler o cadastro (57014).",
    code: "57014",
  });
});
