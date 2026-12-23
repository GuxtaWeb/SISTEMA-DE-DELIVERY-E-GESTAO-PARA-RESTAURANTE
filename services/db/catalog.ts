import { cacheLife, cacheTag } from "next/cache";
import { cacheTags } from "@/config/cache-tags";
import { createPublicClient } from "@/lib/supabase/public";
import type { getSupabaseEnv } from "@/lib/supabase/env";
import { secondsUntilPromoChange, toCatalog } from "./catalog-rows";
import { cacheTimes, readAll, retryOnce } from "./read";

export type Source = NonNullable<ReturnType<typeof getSupabaseEnv>>;

/** O cardápio como está no banco agora, e por quanto tempo ele vale. */
export function loadCatalog(source: Source) {
  const client = createPublicClient(source);
  const exact = { count: "exact" } as const;

  return retryOnce(async () => {
    // Tabelas separadas: embutir uma na outra sai muito mais lento.
    const [
      categories,
      products,
      optionGroups,
      options,
      groupLinks,
      comboItems,
    ] = await Promise.all([
      readAll("categories", () =>
        client.from("categories").select("*", exact).order("id"),
      ),
      readAll("products", () =>
        client.from("products").select("*", exact).order("id"),
      ),
      readAll("product_option_groups", () =>
        client.from("product_option_groups").select("*", exact).order("id"),
      ),
      readAll("product_options", () =>
        client.from("product_options").select("*", exact).order("id"),
      ),
      readAll("product_option_group_links", () =>
        client
          .from("product_option_group_links")
          .select("*", exact)
          .order("product_id")
          .order("group_id"),
      ),
      readAll("combo_items", () =>
        client
          .from("combo_items")
          .select("*", exact)
          .order("combo_id")
          .order("product_id"),
      ),
    ]);

    const now = new Date();
    const catalog = toCatalog(
      {
        categories,
        products,
        optionGroups,
        options,
        groupLinks,
        comboItems,
      },
      { supabaseUrl: source.url, now },
    );
    return { catalog, seconds: secondsUntilPromoChange(products, now) };
  });
}

export async function readCatalog(source: Source) {
  "use cache";
  cacheTag(cacheTags.catalog);
  const { catalog, seconds } = await loadCatalog(source);
  cacheLife({ ...cacheTimes, revalidate: seconds });
  return catalog;
}
