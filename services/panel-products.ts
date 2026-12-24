import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { PanelCategory, PanelProduct } from "@/types/panel";
import { toPanelProducts } from "./db/panel-product-rows";
import { readAll, unwrap } from "./db/read";
import { readPanelCategories } from "./panel-categories";

/** Os produtos do painel, escondidos também. Com a sessão e sem cache. */
export async function readPanelProducts(): Promise<{
  products: PanelProduct[];
  categories: PanelCategory[];
  timeZone: string;
}> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");

  const { supabase } = await createClient(env);
  const [rows, categories, settings] = await Promise.all([
    readAll("products", () =>
      supabase
        .from("products")
        .select(
          "*, product_option_group_links(group_id, sort_order, created_at), combo_items!combo_items_product_id_fkey(combo_id), featured_slides(count)",
          { count: "exact" },
        )
        .order("id"),
    ),
    readPanelCategories(),
    supabase.from("restaurant_settings").select("time_zone").single(),
  ]);

  return {
    products: toPanelProducts(rows, env.url),
    categories,
    timeZone: unwrap("restaurant_settings", settings).time_zone,
  };
}
