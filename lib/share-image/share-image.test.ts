import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { sceneIds } from "@/lib/scenes/scenes";
import { demoCatalog } from "@/services/demo/catalog";
import { drawEmptyStage, drawShareImage } from "./share-image";

const MAX_BYTES = 60 * 1024;

/** O que o servidor local entrega como foto. */
let served: Buffer;
const server = createServer((_, response) => {
  response.writeHead(200, { "content-type": "image/jpeg" });
  response.end(served);
});
let url: string;

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  // A foto só é baixada do armazenamento do banco.
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", origin);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_teste");
  url = `${origin}/storage/v1/object/public/cardapio/photo`;
});

afterAll(() => {
  vi.unstubAllEnvs();
  server.closeAllConnections();
  server.close();
});

async function expectShareable(image: Uint8Array) {
  const { format, width, height } = await sharp(image).metadata();
  expect({ format, width, height }).toEqual({
    format: "jpeg",
    width: 1200,
    height: 630,
  });
  expect(image.length).toBeLessThanOrEqual(MAX_BYTES);
}

test("sem foto, cada cena tem a sua imagem", async () => {
  const images = await Promise.all(
    sceneIds.map((sceneId) => drawShareImage({ photo: null, sceneId })),
  );

  for (const image of images) await expectShareable(image);
  const distinct = new Set(
    images.map((image) => Buffer.from(image).toString("base64")),
  );
  expect(distinct.size).toBe(sceneIds.length);
}, 30_000);

test("foto do disco e por endereço dão a mesma imagem", async () => {
  const src = "/images/products/x-bacon.webp";
  served = await readFile(`public${src}`);

  expect(await drawShareImage({ photo: url, sceneId: "brasa" })).toEqual(
    await drawShareImage({ photo: src, sceneId: "brasa" }),
  );
});

test("foto muito detalhada perde qualidade até caber", async () => {
  const noise = sharp({
    create: {
      width: 980,
      height: 530,
      channels: 3,
      background: "#000",
      noise: { type: "gaussian", mean: 128, sigma: 70 },
    },
  }).blur(1);
  served = await noise.jpeg({ quality: 95 }).toBuffer();
  const at84 = await sharp(served).jpeg({ quality: 84, mozjpeg: true });
  expect((await at84.toBuffer()).length).toBeGreaterThan(MAX_BYTES);

  await expectShareable(
    await drawShareImage({ photo: url, sceneId: "brasa" }),
  );
}, 30_000);

test("foto de celular sai em pé", async () => {
  // Gravada deitada, com a anotação de girar.
  served = await sharp({
    create: { width: 400, height: 200, channels: 3, background: "#00f" },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();

  const image = await drawShareImage({ photo: url, sceneId: "brasa" });
  const { data } = await sharp(image).raw().toBuffer({
    resolveWithObject: true,
  });
  const blueAt = (x: number) => data[(400 * 1200 + x) * 3 + 2];

  expect(blueAt(600)).toBeGreaterThan(200);
  expect(blueAt(200)).toBeLessThan(100);
});

/** Onde começa cada letra da marca. */
const letterLefts = (svg: string) =>
  [...svg.matchAll(/<path transform="translate\(([\d.]+)/g)].map(([, x]) =>
    Number(x),
  );

// O sharp da Vercel não tem fontes nem entende CSS.
test.each(sceneIds)("o desenho da cena %s não depende do site", (sceneId) => {
  const svg = drawEmptyStage(sceneId);

  expect(svg).not.toMatch(/<text|font-family|var\(|color-mix|currentColor/);
});

test.each([
  ["letra que a fonte não tem é pulada", "Ta🍲cho", "Tacho"],
  ["acento separado é juntado", "Ac\u0327ai\u0301", "Açaí"],
])("nome: %s", (_, name, same) => {
  expect(drawEmptyStage("brasa", name)).toBe(drawEmptyStage("brasa", same));
});

test("as letras se aproximam como no site", () => {
  const [T, a] = letterLefts(drawEmptyStage("brasa", "Ta"));

  // O T avança 939 milésimos do corpo 100; o par "Ta" recua 120.
  expect(a - T).toBeCloseTo(81.9);
});

test("nome comprido encolhe até caber", () => {
  const lefts = letterLefts(
    drawEmptyStage("brasa", "Restaurante e Lanchonete da Praça"),
  );

  expect(Math.min(...lefts)).toBeGreaterThan(80);
  expect(Math.max(...lefts)).toBeLessThan(1120);
});

test.each(demoCatalog.products)(
  "$slug: imagem leve, com e sem foto",
  async ({ image, sceneId }) => {
    await expectShareable(
      await drawShareImage({ photo: image!.src, sceneId }),
    );
    await expectShareable(await drawShareImage({ photo: null, sceneId }));
  },
  30_000,
);
