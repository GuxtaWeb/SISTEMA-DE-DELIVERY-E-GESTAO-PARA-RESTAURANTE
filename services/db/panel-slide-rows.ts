import type { Json, Tables } from "@/types/database";
import type { PanelSlide, PanelSlidePiece } from "@/types/panel";
import { parseList, photoUrl, sortRows, toPicture } from "./shared-rows";
import { pieceSchema } from "./showcase-rows";

export type PanelSlideRow = Tables<"featured_slides">;

export function toPanelSlides(
  rows: PanelSlideRow[],
  supabaseUrl: string,
): PanelSlide[] {
  const pieces = (list: Json, column: string, row: string) =>
    parseList(pieceSchema, list, `featured_slides.${column}`, row).map(
      ({ path, width, height, scale, rotation }) => ({
        photo: {
          path,
          width,
          height,
          src: photoUrl(supabaseUrl, path),
        } satisfies PanelSlidePiece,
        scale: scale ?? null,
        rotation: rotation ?? null,
      }),
    );

  return sortRows(rows).map((row) => {
    const picture = toPicture("featured_slides", row, row.id, supabaseUrl);

    return {
      id: row.id,
      sceneId: row.scene,
      eyebrow: row.eyebrow,
      title: row.title,
      description: row.description,
      photo: picture && { ...picture, path: row.image_path! },
      productId: row.product_id,
      categoryId: row.category_id,
      primaryLabel: row.primary_label,
      secondaryLabel: row.secondary_label,
      ingredients: pieces(row.ingredients, "ingredients", row.id),
      particles: pieces(row.particles, "particles", row.id).map(
        ({ photo }) => photo,
      ),
      isActive: row.is_active,
    };
  });
}
