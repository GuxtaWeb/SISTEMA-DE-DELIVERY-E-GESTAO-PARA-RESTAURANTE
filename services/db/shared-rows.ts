import { z } from "zod";
import type { Picture } from "@/types/catalog";
import { photoBaseUrl } from "@/lib/supabase/storage";
import type { Json } from "@/types/database";

/* O que os conversores de linhas do banco dividem. */

/** Aponta o campo e a linha, sem despejar o conteúdo dela. */
export function formatError(field: string, row: string, problem: string): Error {
  return new Error(`${field} (linha ${row}): ${problem}`);
}

export function photoUrl(supabaseUrl: string, path: string): string {
  // Parte a parte: as barras das pastas não podem ser codificadas.
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${photoBaseUrl(supabaseUrl)}${encoded}`;
}

type PictureColumns = {
  image_path: string | null;
  image_width: number | null;
  image_height: number | null;
};

export function toPicture(
  table: string,
  columns: PictureColumns,
  row: string,
  supabaseUrl: string,
): Picture | null {
  const { image_path, image_width, image_height } = columns;
  if (image_path !== null && image_width !== null && image_height !== null) {
    return {
      src: photoUrl(supabaseUrl, image_path),
      width: image_width,
      height: image_height,
    };
  }
  if (image_path === null && image_width === null && image_height === null) {
    return null;
  }

  const missing =
    image_path === null
      ? "image_path"
      : image_width === null
        ? "image_width"
        : "image_height";
  throw formatError(`${table}.${missing}`, row, "a foto está pela metade");
}

/** Texto ISO se compara direto; `localeCompare` trocaria "+" e "." de lugar. */
export const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Cópia ordenada. No empate total, vale a ordem de chegada. */
export function sortRows<Row extends { sort_order: number; created_at: string }>(
  rows: Row[],
): Row[] {
  return rows.toSorted(
    (a, b) =>
      a.sort_order - b.sort_order || compareText(a.created_at, b.created_at),
  );
}

/** Os checks do banco podem mudar: o Json é conferido de novo na leitura. */
export function parseList<Item extends z.ZodType>(
  item: Item,
  list: Json,
  field: string,
  row: string,
): z.output<Item>[] {
  const result = z.array(item).safeParse(list);
  if (result.success) return result.data;

  const [position] = result.error.issues[0].path;
  throw formatError(
    field,
    row,
    typeof position === "number"
      ? `item ${position + 1} da lista fora do formato`
      : "precisa ser uma lista",
  );
}
