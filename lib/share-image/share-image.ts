import sharp from "sharp";
import { logoRatio, PLATES, WIDE, type Plate } from "@/lib/brand/logo-plate";
import { nameLines } from "@/lib/brand/name-lines";
import { scenes, type SceneId, type ScenePalette } from "@/lib/scenes/scenes";
import type { BrandLogo } from "@/types/restaurant";
import art from "./art.json";
import { loadPhoto } from "./load-photo";

/*
 * A imagem que aparece quando alguém manda um link da loja no WhatsApp.
 * Só o servidor importa este arquivo: a arte é pesada para o navegador.
 */

export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

/** O WhatsApp ignora imagens pesadas. */
const MAX_BYTES = 60 * 1024;
/** Onde o prato pousa, em pixels a partir do topo. */
const FLOOR = 582;

/*
 * Sem foto: o tacho em cima e a marca embaixo. Os dois cabem no quadrado do
 * meio, porque o WhatsApp às vezes corta a miniatura assim.
 */
const POT = { scale: 1.1, top: -30 };
const BRAND = { centerY: 524, fontSize: 100 };
/** O quadrado do meio, com uma folga. */
const SQUARE = 600;
/** Menor que isto, o nome ganha mais uma linha. */
const SMALL = { oneLine: 64, twoLines: 40 };
/** A altura de cada linha, em relação ao corpo. */
const LINE_HEIGHT = 1.12;
/** O que sobra abaixo do tacho para as linhas. */
const TEXT_HEIGHT = 150;
/** As proporções do Logo, em relação ao corpo da letra. */
const MARK = { size: 1.7, gap: 0.4 };
/** A margem da placa, em relação à altura dela. */
const PAD = 0.08;

const letters = art.letters as unknown as Record<string, [number, string]>;
const kerning = art.kerning as Record<string, number>;

type Props = {
  photo: string | null;
  sceneId: SceneId;
  name: string;
  logo?: BrandLogo | null;
};

/** O logotipo já baixado e recortado, pronto para entrar no desenho. */
export type Stamp = { href: string; ratio: number; plate: Plate | null };

/**
 * O prato na cena dele; sem foto, o tacho e a marca. Em JPEG. Logotipo que não
 * abre vira erro: quem chama decide, sem guardar.
 */
export async function drawShareImage({
  photo,
  sceneId,
  name,
  logo = null,
}: Props): Promise<Uint8Array<ArrayBuffer>> {
  const picture = photo
    ? await placeDish(photo, scenes[sceneId].palette)
    : sharp(
        Buffer.from(
          drawEmptyStage(sceneId, name, logo && (await stampOf(logo))),
        ),
      );

  // Foto com muito detalhe pesa mais: a qualidade cede até caber.
  for (let quality = 84; ; quality -= 8) {
    const image = await picture
      .clone()
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
    if (image.length <= MAX_BYTES || quality <= 12) {
      return new Uint8Array(image);
    }
  }
}

async function stampOf({ src, plate, crop }: BrandLogo): Promise<Stamp> {
  const upright = await sharp(await loadPhoto(src))
    .autoOrient()
    .png()
    .toBuffer({ resolveWithObject: true });
  let picture = sharp(upright.data);
  if (crop) {
    const { width, height } = upright.info;
    const left = Math.floor(crop.left * width);
    const top = Math.floor(crop.top * height);
    picture = picture.extract({
      left,
      top,
      width: Math.max(1, Math.min(width - left, Math.round(crop.width * width))),
      height: Math.max(
        1,
        Math.min(height - top, Math.round(crop.height * height)),
      ),
    });
  }
  const { data, info } = await picture
    .resize({ width: 1200, height: 340, fit: "inside" })
    .png()
    .toBuffer({ resolveWithObject: true });
  return {
    href: `data:image/png;base64,${data.toString("base64")}`,
    ratio: logoRatio({ ...info, crop: null }),
    plate,
  };
}

async function placeDish(src: string, palette: ScenePalette) {
  const source = sharp(await loadPhoto(src));
  const { format } = await source.metadata();
  // autoOrient: foto de celular vem deitada, com a rotação só anotada.
  const resized = source
    .autoOrient()
    .resize({ width: 980, height: 530, fit: "inside" });
  // Em PNG, para o JPEG não perder qualidade duas vezes. O WebP perde pouco.
  if (format !== "webp") resized.png();
  const dish = await resized.toBuffer({ resolveWithObject: true });
  const { width, height } = dish.info;

  const shadow = `<radialGradient id="shadow">
      <stop offset="0" stop-opacity=".55"/>
      <stop offset="1" stop-opacity="0"/>
    </radialGradient>
    <ellipse cx="50%" cy="${FLOOR - 12}" rx="${width * 0.52}" ry="34" fill="url(#shadow)"/>`;

  return sharp(Buffer.from(drawWall(palette, shadow))).composite([
    {
      input: dish.data,
      left: Math.round((size.width - width) / 2),
      top: FLOOR - height,
    },
  ]);
}

/** A parede da cena, com a luz atrás do prato. */
function drawWall(
  { stage, backdrop, glow }: ScenePalette,
  front: string,
): string {
  const { width, height } = size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <radialGradient id="light" cx="50%" cy="56%" r="58%">
      <stop offset="0" stop-color="${glow}" stop-opacity=".66"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="edges" r="75%">
      <stop offset=".4" stop-color="${stage}" stop-opacity="0"/>
      <stop offset="1" stop-color="${stage}" stop-opacity=".8"/>
    </radialGradient>
    <rect width="100%" height="100%" fill="${backdrop}"/>
    <rect width="100%" height="100%" fill="url(#light)"/>
    <rect width="100%" height="100%" fill="url(#edges)"/>
    ${front}
  </svg>`;
}

/** O palco da página inicial: parede, piso em curva, tacho e marca. */
export function drawEmptyStage(
  sceneId: SceneId,
  name: string,
  stamp: Stamp | null = null,
): string {
  const { palette } = scenes[sceneId];
  const { stage, glow, ink } = palette;
  const potWidth = 640 * POT.scale;
  const pot = paint(art.pot, palette).replace(
    "<svg ",
    `<svg x="${(size.width - potWidth) / 2}" y="${POT.top}" width="${potWidth}" height="${430 * POT.scale}" `,
  );

  return drawWall(
    palette,
    `<radialGradient id="floor" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(600 0) scale(1700 486)">
      <stop offset=".76" stop-color="${stage}" stop-opacity="0"/>
      <stop offset=".88" stop-color="${stage}" stop-opacity=".55"/>
      <stop offset="1" stop-color="${stage}"/>
    </radialGradient>
    <radialGradient id="pool">
      <stop offset="0" stop-color="${glow}" stop-opacity=".55"/>
      <stop offset=".46" stop-color="${glow}" stop-opacity=".22"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <rect width="100%" height="100%" fill="url(#floor)"/>
    <ellipse cx="600" cy="412" rx="520" ry="66" fill="url(#pool)"/>
    ${pot}
    <g color="${ink}">${drawBrand(name, palette, stamp)}</g>`,
  );
}

/**
 * Símbolo e nome, centrados; o nome em contornos da fonte dos títulos. Sem
 * nenhuma letra que a arte desenhe, fica só o símbolo. O logotipo entra no
 * lugar do símbolo; o largo, sozinho.
 */
function drawBrand(
  name: string,
  palette: ScenePalette,
  stamp: Stamp | null,
): string {
  // Com a placa, a margem entra na largura.
  const shape = stamp
    ? stamp.plate
      ? stamp.ratio * (1 - 2 * PAD) + 2 * PAD
      : stamp.ratio
    : 1;
  if (stamp && stamp.ratio > WIDE) {
    const width = Math.min(SQUARE, TEXT_HEIGHT * shape);
    const height = width / shape;
    return drawStamp(stamp, {
      x: (size.width - width) / 2,
      y: BRAND.centerY - height / 2,
      width,
      height,
    });
  }

  const markEms = MARK.size * shape;
  const lines = fitName(drawable(name), markEms).map(setLine);
  const widest = Math.max(0, ...lines.map(({ width }) => width));
  const ems = lines.length
    ? markEms + MARK.gap + widest / art.unitsPerEm
    : markEms;
  const fontSize = Math.min(
    BRAND.fontSize,
    SQUARE / ems,
    TEXT_HEIGHT / (LINE_HEIGHT * Math.max(1, lines.length)),
  );
  const scale = fontSize / art.unitsPerEm;
  const left = (size.width - ems * fontSize) / 2;
  const markSize = MARK.size * fontSize;
  const textLeft = left + (markEms + MARK.gap) * fontSize;
  const step = LINE_HEIGHT * fontSize;
  const firstBaseline =
    BRAND.centerY +
    (art.capHeight * scale) / 2 -
    (step * (lines.length - 1)) / 2;

  const box = {
    x: left,
    y: BRAND.centerY - markSize / 2,
    width: markEms * fontSize,
    height: markSize,
  };
  const mark = stamp
    ? drawStamp(stamp, box)
    : paint(art.mark, palette).replace(
        "<svg ",
        `<svg x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" `,
      );
  const text = lines
    .flatMap(({ glyphs }, line) =>
      glyphs.map(
        ({ x, path }) =>
          `<path transform="translate(${textLeft + x * scale} ${firstBaseline + step * line}) scale(${scale} ${-scale})" d="${path}"/>`,
      ),
    )
    .join("");

  return `${mark}<g fill="${palette.ink}">${text}</g>`;
}

type Box = { x: number; y: number; width: number; height: number };

/** O logotipo de cantos redondos, sobre a placa se ele for transparente. */
function drawStamp({ href, plate }: Stamp, { x, y, width, height }: Box) {
  const pad = plate ? height * PAD : 0;
  const frame = `x="${x}" y="${y}" width="${width}" height="${height}" rx="${height * 0.18}"`;
  const back = plate ? `<rect ${frame} fill="${PLATES[plate]}"/>` : "";
  return `<clipPath id="logo"><rect ${frame}/></clipPath>
    <g clip-path="url(#logo)">${back}<image href="${href}" x="${x + pad}" y="${y + pad}" width="${width - 2 * pad}" height="${height - 2 * pad}"/></g>`;
}

/** Letras que a arte não tem e em que o traço não é um acento que se separe. */
const PLAIN: Record<string, string> = { Ł: "L", ł: "l", Đ: "D", đ: "d" };

/** Letra acentuada que a arte não tem perde o acento; o resto sem saída some. */
function drawable(name: string): string {
  const has = (character: string) => Object.hasOwn(letters, character);
  return [...name.normalize("NFC")]
    .map((character) => {
      if (/\s/.test(character)) return " ";
      if (has(character)) return character;
      const plain = PLAIN[character] ?? character.normalize("NFD")[0];
      return has(plain) ? plain : "";
    })
    .join("")
    .replace(/ +/g, " ")
    .trim();
}

/** Uma linha; comprido demais, duas; muito comprido, três. */
function fitName(name: string, markEms: number): string[] {
  if (!name) return [];
  const fontSize = (lines: string[]) =>
    SQUARE /
    (markEms +
      MARK.gap +
      Math.max(...lines.map((line) => setLine(line).width)) / art.unitsPerEm);

  if (fontSize([name]) >= SMALL.oneLine) return [name];
  const two = nameLines(name, { fits: 0, maxLines: 2 });
  return fontSize(two) >= SMALL.twoLines
    ? two
    : nameLines(name, { fits: 0, maxLines: 3 });
}

/** Onde cai cada letra, em unidades da fonte. */
function setLine(line: string) {
  const glyphs: { x: number; path: string }[] = [];
  let width = 0;
  let previous = "";
  for (const character of line) {
    // O hífen de uma palavra partida pode não estar na arte.
    if (!Object.hasOwn(letters, character)) continue;
    const [advance, path] = letters[character];
    width += kerning[previous + character] ?? 0;
    glyphs.push({ x: width, path });
    width += advance;
    previous = character;
  }
  return { glyphs, width };
}

/**
 * Troca as cores do CSS pelas da cena: o sharp não entende var(), color-mix()
 * nem currentColor.
 */
function paint(markup: string, palette: ScenePalette): string {
  const variables: Record<string, string> = {
    "scene-stage": palette.stage,
    "scene-backdrop": palette.backdrop,
    "food-light": palette.food.light,
    "food-base": palette.food.base,
    "food-dark": palette.food.dark,
  };
  return markup
    .replace(/var\(--([\w-]+), #\w+\)/g, (_, key) => variables[key])
    .replace(
      /color-mix\(in oklab, (#\w{6}) 38%, #000\)/g,
      (_, color) => darken(color),
    )
    .replaceAll("currentColor", palette.ink);
}

/** 38% da cor com preto em oklab dá cerca de 27% de cada canal sRGB. */
function darken(color: string): string {
  const channels = color.slice(1).match(/../g)!;
  return `#${channels
    .map((hex) =>
      Math.round(parseInt(hex, 16) * 0.27)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
