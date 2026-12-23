import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import sharp from "sharp";
import { scenes, type ScenePalette } from "@/lib/scenes/scenes";
import { getProduct } from "@/services/catalog";

export { generateStaticParams } from "./params";

export const alt = "Foto do prato";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

/** Onde o prato pousa, em pixels a partir do topo. */
const FLOOR = 582;

type Props = { params: Promise<{ slug: string }> };

/** O que aparece quando alguém manda o link do prato no WhatsApp. */
export default async function ShareImage({ params }: Props) {
  const image = await drawShareImage((await params).slug);
  return new Response(image, { headers: { "Content-Type": contentType } });
}

/** O prato na cena dele. Em JPEG porque o WhatsApp ignora imagens pesadas. */
async function drawShareImage(slug: string) {
  "use cache";
  cacheLife("max");

  const product = await getProduct(slug);
  if (!product?.image) {
    return new Uint8Array(
      await readFile(join(process.cwd(), "app/(store)/opengraph-image.jpg")),
    );
  }

  const dish = await sharp(join(process.cwd(), "public", product.image.src))
    .resize({ width: 980, height: 530, fit: "inside" })
    .toBuffer({ resolveWithObject: true });
  const { width, height } = dish.info;
  const { palette } = scenes[product.sceneId];

  const image = await sharp(Buffer.from(drawWall(palette, width)))
    .composite([
      {
        input: dish.data,
        left: Math.round((size.width - width) / 2),
        top: FLOOR - height,
      },
    ])
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
  return new Uint8Array(image);
}

/** A parede da cena, com a luz atrás do prato e a sombra embaixo dele. */
function drawWall(
  { stage, backdrop, glow }: ScenePalette,
  dishWidth: number,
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
    <radialGradient id="shadow">
      <stop offset="0" stop-opacity=".55"/>
      <stop offset="1" stop-opacity="0"/>
    </radialGradient>
    <rect width="100%" height="100%" fill="${backdrop}"/>
    <rect width="100%" height="100%" fill="url(#light)"/>
    <rect width="100%" height="100%" fill="url(#edges)"/>
    <ellipse cx="50%" cy="${FLOOR - 12}" rx="${dishWidth * 0.52}" ry="34" fill="url(#shadow)"/>
  </svg>`;
}
