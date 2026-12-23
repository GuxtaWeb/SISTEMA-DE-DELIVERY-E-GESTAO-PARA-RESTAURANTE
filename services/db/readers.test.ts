import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { cacheLife, cacheTag } from "next/cache";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import { getCatalog, getCatalogNow } from "@/services/catalog";
import { demoCatalog } from "@/services/demo/catalog";
import { demoRestaurant } from "@/services/demo/restaurant";
import { restoreDemo } from "@/services/demo/round-trip";
import { demoShowcase } from "@/services/demo/showcase";
import { toDemoRows } from "@/services/demo/to-rows";
import { getRestaurant } from "@/services/restaurant";
import { getShowcase } from "@/services/showcase";

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

const rows = toDemoRows();
const tables: Record<string, object[]> = {
  categories: rows.catalog.categories,
  products: rows.catalog.products,
  product_option_groups: rows.catalog.optionGroups,
  product_options: rows.catalog.options,
  product_option_group_links: rows.catalog.groupLinks,
  combo_items: rows.catalog.comboItems,
  featured_slides: rows.slides,
  restaurant_settings: [rows.settings],
  business_hours: rows.hours,
  delivery_zones: rows.zones,
};

type Request = { table: string; url: URL; headers: IncomingHttpHeaders };
let requests: Request[] = [];
/** O que o teste quer estragar: devolve as linhas, ou um status de erro. */
let answer: (table: string, list: object[]) => object[] | number;

/** O bastante do PostgREST: trecho, contagem e linha única. */
const server = createServer((request, response) => {
  const url = new URL(request.url!, "http://localhost");
  const table = url.pathname.replace("/rest/v1/", "");
  requests.push({ table, url, headers: request.headers });

  const list = answer(table, tables[table]);
  if (typeof list === "number") {
    response.writeHead(list, { "content-type": "application/json" });
    response.end(JSON.stringify({ message: "banco fora do ar", code: "XX000" }));
    return;
  }

  const from = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 1000);
  const slice = list.slice(from, from + limit);
  const single = request.headers.accept?.includes("pgrst.object");
  response.writeHead(200, {
    "content-type": "application/json",
    "content-range": `${from}-${from + slice.length - 1}/${list.length}`,
  });
  response.end(JSON.stringify(single ? slice[0] : slice));
});
let origin: string;

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", origin);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_teste");
  requests = [];
  answer = (_, list) => list;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const YEAR = 365 * 24 * 60 * 60;
const life = (revalidate: number) => ({ stale: 300, revalidate, expire: YEAR });
const tags = () => vi.mocked(cacheTag).mock.calls.flat();
const asked = (table: string) =>
  requests.filter((request) => request.table === table);

test("a loja mostra o que está no banco", async () => {
  const [catalog, showcase, restaurant] = await Promise.all([
    getCatalog(),
    getShowcase(),
    getRestaurant(),
  ]);

  expect(restoreDemo({ catalog, showcase, restaurant }, origin)).toStrictEqual({
    catalog: demoCatalog,
    showcase: demoShowcase,
    restaurant: demoRestaurant,
  });
});

test("lê sem cookie, sem sessão, sem cache do fetch e com prazo", async () => {
  const fetched = vi.spyOn(globalThis, "fetch");
  const timeout = vi.spyOn(AbortSignal, "timeout");
  await getCatalog();

  for (const { headers } of requests) {
    expect(headers.cookie).toBeUndefined();
    expect(headers.apikey).toBe("sb_publishable_teste");
    expect(headers.authorization).toBe("Bearer sb_publishable_teste");
  }
  for (const [, init] of fetched.mock.calls) {
    expect(init).toMatchObject({ cache: "no-store" });
  }
  expect(timeout).toHaveBeenCalledWith(10_000);
});

test("pede tudo ordenado por chave única", async () => {
  await getCatalog();

  const order = (table: string) => asked(table)[0].url.searchParams.get("order");
  expect(order("products")).toBe("id.asc");
  expect(order("product_option_group_links")).toBe(
    "product_id.asc,group_id.asc",
  );
  expect(order("combo_items")).toBe("combo_id.asc,product_id.asc");
});

test("o Pix não é pedido", async () => {
  await getRestaurant();

  const select = asked("restaurant_settings")[0].url.searchParams.get("select");
  expect(select).toContain("default_fee_cents");
  expect(select).not.toMatch(/pix_|\*/);
});

test("cardápio: etiqueta, e validade até a virada da promoção", async () => {
  await getCatalog();

  expect(tags()).toEqual(["catalogo"]);
  expect(cacheLife).toHaveBeenCalledWith(life(3600));

  const inTwoMinutes = new Date(Date.now() + 120_000).toISOString();
  answer = (table, list) =>
    table === "products"
      ? list.map((row) => ({ ...row, promo_starts_at: inTwoMinutes }))
      : list;
  await getCatalog();

  const [{ revalidate }] = vi.mocked(cacheLife).mock.lastCall as unknown as [
    { revalidate: number },
  ];
  expect(revalidate).toBeGreaterThan(110);
  expect(revalidate).toBeLessThanOrEqual(120);
});

test("banner e restaurante: etiquetas e uma hora", async () => {
  await getShowcase();
  expect(new Set(tags())).toEqual(new Set(["vitrine", "catalogo"]));
  expect(cacheLife).toHaveBeenCalledWith(life(3600));

  vi.clearAllMocks();
  await getRestaurant();
  expect(tags()).toEqual(["configuracoes", "entrega"]);
  expect(cacheLife).toHaveBeenCalledWith(life(3600));
});

test("leitura na hora não passa pelo cache", async () => {
  const catalog = await getCatalogNow();

  expect(catalog.products).toHaveLength(demoCatalog.products.length);
  expect(cacheTag).not.toHaveBeenCalled();
  expect(cacheLife).not.toHaveBeenCalled();
});

test.each([
  ["cardápio", getCatalog, "products"],
  ["cardápio na hora", getCatalogNow, "products"],
  ["banner", getShowcase, "featured_slides"],
  ["restaurante", getRestaurant, "business_hours"],
] as const)("banco com falha vira erro: %s", async (_, read, table) => {
  answer = (name, list) => (name === table ? 503 : list);

  await expect(read()).rejects.toThrow(
    new RegExp(`${table}.*banco fora do ar`),
  );
  // Só a nossa segunda leitura: o cliente do Supabase não repete sozinho.
  expect(asked(table)).toHaveLength(2);
});

test("edição no meio da leitura se resolve na segunda", async () => {
  let first = true;
  answer = (table, list) => {
    if (table !== "categories" || !first) return list;
    first = false;
    return list.slice(1);
  };

  const catalog = await getCatalogNow();

  expect(catalog.categories).toHaveLength(demoCatalog.categories.length);
  expect(asked("categories")).toHaveLength(2);
});
