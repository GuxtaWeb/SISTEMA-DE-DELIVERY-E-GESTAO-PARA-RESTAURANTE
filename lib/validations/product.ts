import { z } from "zod";
import { isLocalDateTime } from "@/lib/calculations/local-time";
import { sceneIds } from "@/lib/scenes/scenes";
import { cleanLine } from "@/lib/utils/clean-line";
import { PHOTO_MISSING, photoSchema } from "./photo";

export const PRODUCT_NAME_MAX = 60;
export const PRODUCT_DESCRIPTION_MAX = 300;
export const PRODUCT_BADGE_MAX = 24;
export const PRODUCT_PRICE_MAX = 9_999_999;
export const PRODUCT_GROUPS_MAX = 20;

const MONEY = "Escreva um valor, como 12,50";
const DATE = "Confira a data e a hora";

const line = (max: number, tooLong: string, empty?: string) =>
  z
    .string(empty)
    .transform(cleanLine)
    .pipe(z.string().min(empty ? 1 : 0, empty).max(max, tooLong));

/** NaN (texto que não é valor) e vazio caem no mesmo aviso. */
const cents = z.int(MONEY).min(1, MONEY);

export const productSchema = z
  .object({
    name: line(
      PRODUCT_NAME_MAX,
      `Use um nome com até ${PRODUCT_NAME_MAX} letras`,
      "Dê um nome ao produto",
    ),
    description: line(
      PRODUCT_DESCRIPTION_MAX,
      `Use uma descrição com até ${PRODUCT_DESCRIPTION_MAX} letras`,
      "Escreva uma descrição",
    ),
    categoryId: z.uuid("Escolha a categoria"),
    // `src` é só a prévia da tela: o servidor não o grava.
    photo: photoSchema.extend({ src: z.string(PHOTO_MISSING) }).nullable(),
    priceCents: cents.max(PRODUCT_PRICE_MAX, "Use um valor de até R$ 99.999,99"),
    promoPriceCents: cents.nullable(),
    promoStartsAt: z.string(DATE),
    promoEndsAt: z.string(DATE),
    badge: line(
      PRODUCT_BADGE_MAX,
      `Use uma etiqueta com até ${PRODUCT_BADGE_MAX} letras`,
    ),
    sceneId: z.enum(sceneIds, "Escolha o visual").nullable(),
    isActive: z.boolean(),
    isAvailable: z.boolean(),
    isFeatured: z.boolean(),
    isBestSeller: z.boolean(),
    groupIds: z
      .array(z.uuid())
      .max(PRODUCT_GROUPS_MAX, `Use até ${PRODUCT_GROUPS_MAX} grupos de opções`)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Há um grupo de opções repetido",
      ),
  })
  .superRefine((product, context) => {
    const { priceCents, promoPriceCents, promoStartsAt, promoEndsAt } = product;
    // Sem promocional as datas não são gravadas: não há o que conferir.
    if (promoPriceCents === null) return;

    const refuse = (path: keyof typeof product, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });

    if (promoPriceCents >= priceCents) {
      refuse("promoPriceCents", "O preço promocional precisa ser menor que o preço");
    }
    for (const key of ["promoStartsAt", "promoEndsAt"] as const) {
      if (product[key] && !isLocalDateTime(product[key])) refuse(key, DATE);
    }
    if (promoStartsAt && promoEndsAt && promoEndsAt <= promoStartsAt) {
      refuse("promoEndsAt", "O fim precisa ser depois do início");
    }
  });

export type ProductForm = z.infer<typeof productSchema>;
