/** As decisões sobre uma foto que não precisam do navegador. */

export type PhotoKind =
  "jpeg" | "png" | "webp" | "gif" | "bmp" | "heic" | "avif";

export const NOT_A_PHOTO =
  "Este arquivo não é uma foto. Escolha uma imagem JPG, PNG ou WebP.";
export const UNOPENED_HEIC =
  "Este aparelho não abre fotos HEIC. Envie pelo próprio iPhone ou salve a foto como JPG antes.";

/** O arquivo não serve: tentar de novo com ele não adianta. */
export class NotAPhotoError extends Error {
  constructor(message = NOT_A_PHOTO) {
    super(message);
    this.name = "NotAPhotoError";
  }
}

/** O servidor recusou e disse por quê: o texto aparece, e dá para tentar de novo. */
export class SendRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SendRefusedError";
  }
}

export function targetSize(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const HEIC = ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"];

/** Pelo conteúdo: o nome e o tipo que o aparelho informa podem mentir. */
export function photoKind(start: Uint8Array): PhotoKind | null {
  const text = String.fromCharCode(...start.subarray(0, 16));

  if (text.startsWith("\xff\xd8\xff")) return "jpeg";
  if (text.startsWith("\x89PNG")) return "png";
  if (text.startsWith("GIF8")) return "gif";
  if (text.startsWith("BM")) return "bmp";
  if (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP") return "webp";
  if (text.slice(4, 8) === "ftyp") {
    const brand = text.slice(8, 12);
    if (brand === "avif" || brand === "avis") return "avif";
    if (HEIC.includes(brand)) return "heic";
  }
  return null;
}

/** O Safari do iPhone não grava WebP pelo canvas. */
export function outputType(writesWebp: boolean, hasTransparency: boolean) {
  if (writesWebp) return "image/webp";
  return hasTransparency ? "image/png" : "image/jpeg";
}
