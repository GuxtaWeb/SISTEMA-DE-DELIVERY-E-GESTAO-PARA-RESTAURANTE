import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BrandMark } from "@/components/brand/brand-mark";
import { CopperPot } from "@/components/brand/copper-pot";

/*
 * art.json é gerado aqui: o desenho dos componentes e as letras da fonte em
 * contorno, porque na Vercel o sharp não tem fontes. Mudou o tacho, o símbolo
 * ou a fonte, este teste falha; para atualizar o arquivo, `npm test -- -u`.
 */

type Glyph = { advanceWidth: number; path: { toSVG(): string } };
type Font = {
  unitsPerEm: number;
  capHeight: number;
  characterSet: number[];
  glyphForCodePoint(codePoint: number): Glyph;
  layout(text: string): {
    glyphs: Glyph[];
    positions: { xAdvance: number }[];
  };
};

async function readFont(): Promise<Font> {
  // O leitor de fontes que já vem dentro do Next.
  const loaded = createRequire(import.meta.url)(
    "next/dist/compiled/@next/font/dist/fontkit",
  ).default;
  return (loaded.default ?? loaded)(
    await readFile("config/fonts/dela-gothic-one-latin.woff2"),
  );
}

const draw = (component: Parameters<typeof createElement>[0]) =>
  renderToStaticMarkup(createElement(component)).replace(/ class="[^"]*"/g, "");

async function buildArt() {
  const font = await readFont();
  // Marcas combinantes ficam de fora: sozinhas, quebram o layout.
  const characters = font.characterSet
    .map((codePoint) => String.fromCodePoint(codePoint))
    .filter((character) => /[\p{L}\p{N}\p{P}\p{S} ]/u.test(character))
    .filter((character) => character !== "\uFFFD");

  const letters = Object.fromEntries(
    characters.map((character) => {
      const glyph = font.glyphForCodePoint(character.codePointAt(0)!);
      return [character, [glyph.advanceWidth, glyph.path.toSVG()]];
    }),
  );

  const kerning: Record<string, number> = {};
  for (const left of characters) {
    for (const right of characters) {
      const { glyphs, positions } = font.layout(left + right);
      // Os pares que viram uma letra só (ligaduras) ficam como estão.
      if (glyphs.length !== 2) continue;
      const adjust = positions[0].xAdvance - glyphs[0].advanceWidth;
      if (adjust !== 0) kerning[left + right] = adjust;
    }
  }

  return {
    pot: draw(CopperPot),
    mark: draw(BrandMark),
    unitsPerEm: font.unitsPerEm,
    capHeight: font.capHeight,
    letters,
    kerning,
  };
}

test("a arte guardada é a dos componentes e da fonte", async () => {
  const art = await buildArt();

  await expect(`${JSON.stringify(art, null, 2)}\n`).toMatchFileSnapshot(
    "./art.json",
  );
}, 60_000);
