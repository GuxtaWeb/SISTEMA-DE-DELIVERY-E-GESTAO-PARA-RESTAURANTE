import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getCatalog, getCatalogNow, getProduct } from "./catalog";
import { loadCatalog, readCatalog } from "./db/catalog";
import { readRestaurant } from "./db/restaurant";
import { readShowcase } from "./db/showcase";
import { demoCatalog } from "./demo/catalog";
import { getRestaurant } from "./restaurant";
import { getShowcase } from "./showcase";

vi.mock("./db/catalog", () => ({ readCatalog: vi.fn(), loadCatalog: vi.fn() }));
vi.mock("./db/restaurant", () => ({ readRestaurant: vi.fn() }));
vi.mock("./db/showcase", () => ({ readShowcase: vi.fn() }));

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_teste");
});

afterEach(() => vi.unstubAllEnvs());

test("banco vazio é loja vazia, não a demonstração", async () => {
  const empty = { categories: [], products: [] };
  vi.mocked(readCatalog).mockResolvedValue(empty);
  vi.mocked(loadCatalog).mockResolvedValue({ catalog: empty } as never);
  vi.mocked(readShowcase).mockResolvedValue([]);

  expect(await getCatalog()).toBe(empty);
  expect(await getCatalogNow()).toBe(empty);
  expect(await getProduct(demoCatalog.products[0].slug)).toBeNull();
  expect(await getShowcase()).toEqual([]);
});

test("banco fora do ar é erro, não a demonstração", async () => {
  const failure = new Error("fora do ar");
  vi.mocked(readCatalog).mockRejectedValue(failure);
  vi.mocked(loadCatalog).mockRejectedValue(failure);
  vi.mocked(readShowcase).mockRejectedValue(failure);
  vi.mocked(readRestaurant).mockRejectedValue(failure);

  for (const read of [getCatalog, getCatalogNow, getShowcase, getRestaurant]) {
    await expect(read()).rejects.toBe(failure);
  }
});
