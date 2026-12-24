import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { analyzeLogo, logoRatio } from "./logo-plate";

type Box = { width: number; height: number; fill: string };

/** Um logotipo de mentira: retângulos sobre um quadro, transparente ou não. */
async function logo(
  width: number,
  height: number,
  boxes: (Box & { left: number; top: number })[],
  background: string | null = null,
) {
  const rects = boxes
    .map(
      ({ left, top, width, height, fill }) =>
        `<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="${fill}"/>`,
    )
    .join("");
  const back = background
    ? `<rect width="100%" height="100%" fill="${background}"/>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${back}${rects}</svg>`;
  const { data } = await sharp(Buffer.from(svg))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width, height };
}

/** Listras que ocupam metade do quadro inteiro, com vãos transparentes. */
const stripes = (...fills: string[]) =>
  logo(
    100,
    100,
    Array.from({ length: 10 }, (_, index) => ({
      left: 0,
      top: index * 10,
      width: 100,
      height: index === 9 ? 10 : 5,
      fill: fills[index % fills.length],
    })),
  );

test.each([
  ["preto", ["#000"], "light"],
  ["branco", ["#fff"], "dark"],
  ["preto e branco", ["#000", "#fff"], "dark"],
  ["amarelo", ["#FFD400"], "dark"],
  ["azul escuro", ["#0B2A6F"], "light"],
])("%s sem fundo vai sobre a placa %s", async (_, fills, plate) => {
  expect(analyzeLogo(await stripes(...fills))).toEqual({ plate, crop: null });
});

test("com fundo próprio, aparece como é", async () => {
  const pixels = await logo(
    100,
    100,
    [{ left: 20, top: 20, width: 60, height: 60, fill: "#000" }],
    "#fff",
  );

  expect(analyzeLogo(pixels)).toEqual({ plate: null, crop: null });
});

test("JPEG não tem transparência", async () => {
  const jpeg = await sharp({
    create: { width: 80, height: 40, channels: 3, background: "#c33" },
  })
    .jpeg()
    .toBuffer();
  const { data } = await sharp(jpeg)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  expect(analyzeLogo({ data, width: 80, height: 40 })?.plate).toBeNull();
});

test("margem transparente grande é recortada", async () => {
  const pixels = await logo(200, 100, [
    { left: 50, top: 25, width: 100, height: 20, fill: "#000" },
  ]);
  const look = analyzeLogo(pixels)!;

  expect(look.crop).toEqual({
    left: 0.25,
    top: 0.25,
    width: 0.5,
    height: 0.2,
  });
  expect(logoRatio({ width: 400, height: 200, crop: look.crop })).toBe(5);
});

describe("formatos extremos", () => {
  test.each([
    [200, 20, 10],
    [20, 100, 0.2],
  ])("%d por %d", async (width, height, ratio) => {
    const look = analyzeLogo(
      await logo(width, height, [], "#123456"),
    )!;

    expect(logoRatio({ width, height, crop: look.crop })).toBe(ratio);
  });
});

test("todo transparente não é logotipo", async () => {
  expect(analyzeLogo(await logo(50, 50, []))).toBeNull();
});
