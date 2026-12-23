import { photoUrl } from "@/services/db/shared-rows";
import { demoCatalog } from "./catalog";
import { demoRestaurant } from "./restaurant";
import { demoShowcase } from "./showcase";
import { demoId } from "./to-rows";

/* Só para os testes: compara com a demonstração o que voltou do banco. */

const groups = demoCatalog.products.flatMap(
  ({ optionGroups }) => optionGroups,
);

/** De cada uuid para o texto que a demonstração usa como id. */
const originals = new Map(
  (
    [
      ["categories", demoCatalog.categories],
      ["products", demoCatalog.products],
      ["product_option_groups", groups],
      ["product_options", groups.flatMap(({ options }) => options)],
      ["featured_slides", demoShowcase],
      ["delivery_zones", demoRestaurant.delivery.zones],
    ] as const
  ).flatMap(([table, items]) =>
    items.map(({ id }) => [demoId(table, id), id] as const),
  ),
);

/** Desfaz só os ids e os endereços de foto, em qualquer profundidade. */
export function restoreDemo(value: unknown, supabaseUrl: string): unknown {
  if (typeof value === "string") {
    const photos = photoUrl(supabaseUrl, "");
    if (value.startsWith(photos)) return `/images/${value.slice(photos.length)}`;
    return originals.get(value) ?? value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => restoreDemo(item, supabaseUrl));
  }
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      restoreDemo(item, supabaseUrl),
    ]),
  );
}
