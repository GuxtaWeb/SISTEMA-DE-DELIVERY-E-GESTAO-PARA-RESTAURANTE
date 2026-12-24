import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { sceneIds } from "@/lib/scenes/scenes";
import { demoCatalog } from "@/services/demo/catalog";
import { drawEmptyStage, drawShareImage } from "./share-image";
import { readLogoLook } from "@/services/brand-logo";

vi.mock("next/cache", () => ({ cacheLife: () => {} }));

const MAX_BYTES = 60 * 1024;
const NAME = "Tacho";
const dish = (photo: string) =>
  drawShareImage({ photo, sceneId: "brasa", name: NAME });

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
    sceneIds.map((sceneId) =>
      drawShareImage({ photo: null, sceneId, name: NAME }),
    ),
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

  expect(await dish(url)).toEqual(await dish(src));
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

  await expectShareable(await dish(url));
}, 30_000);

test("foto de celular sai em pé", async () => {
  // Gravada deitada, com a anotação de girar.
  served = await sharp({
    create: { width: 400, height: 200, channels: 3, background: "#00f" },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();

  const image = await dish(url);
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
  const svg = drawEmptyStage(sceneId, NAME);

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

/** Onde começa cada letra: a linha é a altura dela. */
const starts = (name: string) =>
  [
    ...drawEmptyStage("brasa", name).matchAll(
      /<path transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)/g,
    ),
  ].map(([, x, y, scale]) => ({ x: Number(x), y: Number(y), scale }));

test.each([
  "Restaurante e Pizzaria Dona Conceição da Serra Grande",
  "Supercalifragilisticoexpialidoso Lanches",
  "a".repeat(60),
  "Churrascaria",
  "Açaí do João",
])("%s cabe no quadrado do meio", (name) => {
  for (const { x, y } of starts(name)) {
    expect(x).toBeGreaterThan(285);
    expect(x).toBeLessThan(915);
    expect(y).toBeLessThan(630);
  }
});

test("nome comprido quebra em linhas em vez de sumir", () => {
  const letters = starts("Restaurante e Lanchonete da Praça");

  expect(new Set(letters.map(({ y }) => y)).size).toBe(2);
  // Corpo acima de 40 px: a escala é o corpo sobre 1000.
  expect(Number(letters[0].scale)).toBeGreaterThanOrEqual(0.04);
});

test("acento que a arte não tem cai; o resto sem saída some", () => {
  expect(drawEmptyStage("brasa", "Tacho 🍲 鍋 Bar")).toBe(
    drawEmptyStage("brasa", "Tacho Bar"),
  );
  expect(drawEmptyStage("brasa", "Ŵok")).toBe(drawEmptyStage("brasa", "Wok"));
});

test("letra que não se separa do traço vira a letra comum", () => {
  expect(drawEmptyStage("brasa", "Łódź đi")).toBe(
    drawEmptyStage("brasa", "Lódz di"),
  );
});

test("sem nenhuma letra para desenhar, só o símbolo, no centro", () => {
  const svg = drawEmptyStage("brasa", "🍲 鍋");

  expect(starts("🍲 鍋")).toHaveLength(0);
  expect(svg).toContain('<svg x="515"');
  expect(svg).not.toMatch(/NaN|Infinity/);
});

/** Um retângulo pintado no meio de um quadro, transparente ou não. */
const drawing = (
  width: number,
  height: number,
  fills: string[],
  background = "",
) => {
  const stripe = width / fills.length;
  const rects = fills
    .map(
      (fill, index) =>
        `<rect x="${index * stripe}" y="${height / 8}" width="${stripe}" height="${(height * 3) / 4}" fill="${fill}"/>`,
    )
    .join("");
  const back = background
    ? `<rect width="100%" height="100%" fill="${background}"/>`
    : "";
  return sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${back}${rects}</svg>`,
    ),
  );
};

test.each([
  ["preto sem fundo", 300, 300, ["#000"], ""],
  ["branco sem fundo", 300, 300, ["#fff"], ""],
  ["preto e branco", 300, 200, ["#000", "#fff"], ""],
  ["colorido", 200, 300, ["#0a7", "#d22", "#fc0"], ""],
  ["JPEG com fundo", 400, 300, ["#c22"], "#fff"],
  ["10 por 1", 1000, 100, ["#000"], ""],
  ["1 por 5", 100, 500, ["#000"], ""],
  ["todo transparente", 200, 200, [], ""],
])(
  "logotipo %s",
  async (_, width, height, fills, background) => {
    const file = drawing(width, height, fills, background);
    served = await (background ? file.jpeg() : file.png()).toBuffer();
    // Endereço novo a cada vez, como no Storage.
    const look = await readLogoLook(url);
    const logo = look && { src: url, width, height, ...look };
    const brand = { photo: null, sceneId: "brasa" as const, name: NAME };

    const image = await drawShareImage({ ...brand, logo });

    await expectShareable(image);
    const plain = await drawShareImage(brand);
    if (!logo) return expect(image).toEqual(plain);
    expect(image).not.toEqual(plain);
    // Fora do quadrado do meio, nada muda na faixa da marca.
    const side = { left: 0, top: 450, width: 280, height: 180 };
    const average = async (jpeg: Uint8Array) =>
      (await sharp(await sharp(jpeg).extract(side).toBuffer()).stats())
        .channels[0].mean;
    expect(await average(image)).toBeCloseTo(await average(plain), -1);
  },
  30_000,
);

test("o logotipo preto aparece sobre a placa clara", async () => {
  served = await drawing(300, 300, ["#000"]).png().toBuffer();
  const logo = {
    src: url,
    width: 300,
    height: 300,
    ...(await readLogoLook(url))!,
  };

  const image = await drawShareImage({
    photo: null,
    sceneId: "brasa",
    name: "",
    logo,
  });
  const { data } = await sharp(image).raw().toBuffer({
    resolveWithObject: true,
  });
  const red = (x: number, y: number) => data[(y * 1200 + x) * 3];

  expect(red(600, 524)).toBeLessThan(40);
  // A margem da placa, logo ao lado do desenho.
  expect(red(498, 524)).toBeGreaterThan(220);
});

test("logotipo que não abre vira erro, para não ser guardado", async () => {
  const logo = {
    src: "/images/sumiu.png",
    width: 10,
    height: 10,
    plate: null,
    crop: null,
  };

  await expect(
    drawShareImage({ photo: null, sceneId: "brasa", name: NAME, logo }),
  ).rejects.toThrow();
});

test.each(demoCatalog.products)(
  "$slug: imagem leve, com e sem foto",
  async ({ image, sceneId }) => {
    await expectShareable(
      await drawShareImage({ photo: image!.src, sceneId, name: NAME }),
    );
    await expectShareable(
      await drawShareImage({ photo: null, sceneId, name: NAME }),
    );
  },
  30_000,
);
