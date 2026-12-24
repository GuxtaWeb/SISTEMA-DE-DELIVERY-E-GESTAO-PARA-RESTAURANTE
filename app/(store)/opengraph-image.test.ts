import { beforeEach, expect, test, vi } from "vitest";
import { drawShareImage } from "@/lib/share-image/share-image";
import { demoCatalog } from "@/services/demo/catalog";
import { getProduct } from "@/services/catalog";
import * as store from "./opengraph-image";
import * as dish from "./produto/[slug]/opengraph-image";

vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/services/restaurant", () => ({
  getBrand: async () => ({ name: "Açaí do João" }),
}));
vi.mock("@/services/catalog", () => ({
  getCatalog: vi.fn(),
  getProduct: vi.fn(),
}));

const product = demoCatalog.products[0];
const name = "Açaí do João";
const bytes = async (response: Response) =>
  new Uint8Array(await response.arrayBuffer());
const shareDish = () =>
  dish.default({ params: Promise.resolve({ slug: product.slug }) });

beforeEach(() => {
  vi.mocked(getProduct).mockResolvedValue(product);
});

test("a imagem da loja é o tacho na Brasa", async () => {
  const response = await store.default();

  expect(response.headers.get("content-type")).toBe("image/jpeg");
  expect(await bytes(response)).toEqual(
    await drawShareImage({ photo: null, sceneId: "brasa", name }),
  );
});

test("prato com foto: a foto na cena dele", async () => {
  const response = await shareDish();

  expect(response.headers.get("content-type")).toBe("image/jpeg");
  expect(await bytes(response)).toEqual(
    await drawShareImage({
      photo: product.image!.src,
      sceneId: product.sceneId,
      name,
    }),
  );
});

test("prato sem foto: o tacho na cena dele, não outro prato", async () => {
  vi.mocked(getProduct).mockResolvedValue({
    ...product,
    image: null,
    sceneId: "couve",
  });

  expect(await bytes(await shareDish())).toEqual(
    await drawShareImage({ photo: null, sceneId: "couve", name }),
  );
});

test("prato que não existe: 404 sem imagem", async () => {
  vi.mocked(getProduct).mockResolvedValue(null);
  const response = await shareDish();

  expect(response.status).toBe(404);
  expect(await bytes(response)).toHaveLength(0);
});

test("foto que falha vira erro, para não ser guardada", async () => {
  vi.mocked(getProduct).mockResolvedValue({
    ...product,
    image: { ...product.image!, src: "/images/sumiu.webp" },
  });

  await expect(shareDish()).rejects.toThrow();
});

test.each([store.alt, dish.alt])("descrição sem prato fixo: %s", (alt) => {
  // O `alt` é fixo no build: não pode citar um nome que o painel muda.
  expect(alt).not.toMatch(/Tacho\b(?! de cobre)|X-Tacho|Foto|Açaí/);
});
