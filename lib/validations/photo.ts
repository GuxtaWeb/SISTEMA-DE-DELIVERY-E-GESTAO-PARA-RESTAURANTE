import { z } from "zod";
import type { PhotoFolder } from "@/types/panel";

export const PHOTO_FOLDERS = [
  "produtos",
  "opcoes",
  "banner",
  "marca",
] as const satisfies readonly PhotoFolder[];

/** Os tipos que o aparelho grava, e a extensão de cada um. */
export const EXTENSIONS = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
} as const;

export type PhotoType = keyof typeof EXTENSIONS;

export const PHOTO_MISSING = "A foto não chegou. Envie de novo.";

const UPLOADED =
  /^(produtos|opcoes|banner|marca)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$/;

/** O nome que o servidor gera, na pasta pedida ou em qualquer uma delas. */
export function isUploadedPath(path: string, folder?: PhotoFolder): boolean {
  return UPLOADED.test(path) && (!folder || path.startsWith(`${folder}/`));
}

/** Como o banco: sem barra invertida, controle, parte vazia, `.` ou `..`. */
const isSafePath = (path: string) =>
  !/[\\\p{Cc}]/u.test(path) &&
  path.split("/").every((part) => !["", ".", ".."].includes(part));

const side = z.int(PHOTO_MISSING).min(1, PHOTO_MISSING).max(20000, PHOTO_MISSING);

/**
 * Só o formato seguro: a foto já gravada (a da demonstração) não segue o nome
 * novo. A regra completa é de `confirmPhoto`, que sabe qual é a atual.
 */
export const photoSchema = z.object(
  {
    path: z
      .string(PHOTO_MISSING)
      .max(200, PHOTO_MISSING)
      .refine(isSafePath, PHOTO_MISSING),
    width: side,
    height: side,
  },
  PHOTO_MISSING,
);
