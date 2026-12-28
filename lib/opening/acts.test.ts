import path from "node:path";
import sharp from "sharp";
import { expect, test } from "vitest";
import { acts } from "./acts";

const pictures = acts.flatMap(({ burger, pieces, corners }) => [
  burger.picture,
  burger.firelight,
  ...pieces.map(({ picture }) => picture),
  corners.bottomLeft,
  corners.topRight,
]);

test("cada imagem existe e tem o tamanho declarado", async () => {
  const declared = new Map(pictures.map((picture) => [picture.src, picture]));

  for (const { src, width, height } of declared.values()) {
    const file = path.join(process.cwd(), "public", src);
    const { width: w, height: h } = await sharp(file).metadata();
    expect({ src, width: w, height: h }).toEqual({ src, width, height });
  }
});

test("o clarão do fogo cobre o hambúrguer sem sobra", () => {
  for (const { burger } of acts) {
    const { width, height } = burger.picture;
    expect(burger.firelight.width / burger.firelight.height).toBeCloseTo(
      width / height,
      2,
    );
  }
});

test("os atos têm nomes diferentes, e o hambúrguer, descrição", () => {
  expect(new Set(acts.map(({ id }) => id)).size).toBe(acts.length);
  expect(new Set(acts.map(({ word }) => word)).size).toBe(acts.length);
  for (const { burger } of acts) expect(burger.alt.length).toBeGreaterThan(20);
});
