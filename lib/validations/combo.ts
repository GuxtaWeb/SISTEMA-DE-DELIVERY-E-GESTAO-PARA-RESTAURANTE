import { z } from "zod";
import { checkPromo, menuItemFields } from "./product";

export const COMBO_ITEMS_MAX = 20;
/** O limite de `combo_items.quantity` no banco. */
export const COMBO_QUANTITY_MAX = 20;

const QUANTITY = `Use uma quantidade de 1 a ${COMBO_QUANTITY_MAX}`;

const item = z.object({
  productId: z.uuid("Escolha o produto"),
  quantity: z.int(QUANTITY).min(1, QUANTITY).max(COMBO_QUANTITY_MAX, QUANTITY),
});

export const comboSchema = z
  .object({
    ...menuItemFields("Dê um nome ao combo"),
    items: z
      .array(item, "Escolha ao menos um produto")
      .min(1, "Escolha ao menos um produto")
      .max(COMBO_ITEMS_MAX, `Use até ${COMBO_ITEMS_MAX} produtos no combo`)
      // O Postgres aceita o uuid em maiúsculas: é o mesmo produto.
      .refine(
        (items) =>
          new Set(items.map(({ productId }) => productId.toLowerCase())).size ===
          items.length,
        "Há um produto repetido",
      ),
  })
  .superRefine(checkPromo);

export type ComboForm = z.infer<typeof comboSchema>;
