import sharp from "sharp";
import { expect, test, vi } from "vitest";
import { readLogoLook } from "./brand-logo";
import { getBrand } from "./restaurant";

const picture = vi.hoisted(() => ({
  src: "http://banco.local/storage/v1/object/public/cardapio/marca/a.png",
  width: 40,
  height: 40,
}));
const loadPhoto = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("@/lib/share-image/load-photo", () => ({ loadPhoto }));
vi.mock("./source", () => ({ getSource: () => null }));
vi.mock("./demo/restaurant", () => ({
  demoRestaurant: { name: "Tacho", description: "", logo: picture },
}));

const png = (alpha: number) =>
  sharp({
    create: {
      width: 40,
      height: 40,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha },
    },
  })
    .png()
    .toBuffer();

test("o logotipo chega com a placa dele", async () => {
  loadPhoto.mockResolvedValue(await png(1));

  expect((await getBrand()).logo).toEqual({
    ...picture,
    plate: null,
    crop: null,
  });
});

test("todo transparente fica de fora", async () => {
  loadPhoto.mockResolvedValue(await png(0));

  expect((await getBrand()).logo).toBeNull();
});

test("falha ao baixar não derruba nem é guardada", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  loadPhoto.mockRejectedValue(new Error("Foto não baixada"));

  // O erro sai da leitura guardada, então o Next não o guarda.
  await expect(readLogoLook(picture.src)).rejects.toThrow("não baixada");
  expect(await getBrand()).toMatchObject({ name: "Tacho", logo: null });
  log.mockRestore();
});
