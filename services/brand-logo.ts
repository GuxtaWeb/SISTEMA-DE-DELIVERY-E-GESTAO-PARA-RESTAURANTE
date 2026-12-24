import { cacheLife } from "next/cache";
import sharp from "sharp";
import { analyzeLogo, type LogoLook } from "@/lib/brand/logo-plate";
import { loadPhoto } from "@/lib/share-image/load-photo";

/**
 * Olha os pontos do logotipo. Guardado pelo endereço: foto trocada tem nome
 * novo. A falha sai daqui como erro, e nada é guardado.
 */
export async function readLogoLook(src: string): Promise<LogoLook | null> {
  "use cache";
  cacheLife("max");

  const { data, info } = await sharp(await loadPhoto(src))
    .autoOrient()
    .resize({
      width: 256,
      height: 256,
      fit: "inside",
      withoutEnlargement: true,
    })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return analyzeLogo({ data, width: info.width, height: info.height });
}
