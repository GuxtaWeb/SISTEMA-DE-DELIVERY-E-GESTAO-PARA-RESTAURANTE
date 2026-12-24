import {
  NotAPhotoError,
  outputType,
  photoKind,
  targetSize,
  UNOPENED_HEIC,
} from "./photo-rules";

export type ReducedPhoto = {
  blob: Blob;
  width: number;
  height: number;
  type: string;
};

/**
 * Reduz no aparelho antes de enviar. O <img> já aplica a orientação do EXIF, e
 * regravar pelo canvas apaga o EXIF inteiro, com o GPS junto.
 */
export async function reducePhoto(
  file: Blob,
  { maxSide = 1600, quality = 0.82 } = {},
): Promise<ReducedPhoto> {
  const kind = photoKind(
    new Uint8Array(await file.slice(0, 16).arrayBuffer()),
  );
  if (!kind) throw new NotAPhotoError();

  const url = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new NotAPhotoError(kind === "heic" ? UNOPENED_HEIC : undefined);
    }

    const { width, height } = targetSize(
      image.naturalWidth,
      image.naturalHeight,
      maxSide,
    );
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Sem canvas");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);

    let blob = await write(canvas, "image/webp", quality);
    // Quem não grava WebP devolve PNG sem avisar.
    if (blob.type !== "image/webp") {
      const isSeeThrough = kind !== "jpeg" && hasTransparency(context);
      blob = await write(canvas, outputType(false, isSeeThrough), quality);
    }
    return { blob, width, height, type: blob.type };
  } finally {
    URL.revokeObjectURL(url);
    // Devolve a memória na hora: o iPhone tem pouca para canvas.
    canvas.width = 0;
    canvas.height = 0;
  }
}

function write(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Sem memória"))),
      type,
      quality,
    ),
  );
}

function hasTransparency(context: CanvasRenderingContext2D) {
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) return true;
  }
  return false;
}
