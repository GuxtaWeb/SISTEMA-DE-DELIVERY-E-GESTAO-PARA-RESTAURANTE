import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type {
  PanelCategory,
  PanelOptionGroup,
  PanelProduct,
} from "@/types/panel";
import { toPanelOptionGroups } from "./db/panel-option-group-rows";
import { toPanelProducts } from "./db/panel-product-rows";
import { readAll, unwrap } from "./db/read";
import { readPanelCategories } from "./panel-categories";

/** Os produtos e grupos de opções do painel, escondidos também. Com a sessão e sem cache. */
export async function readPanelProducts(): Promise<{
  products: PanelProduct[];
  categories: PanelCategory[];
  timeZone: string;
  optionGroups: PanelOptionGroup[];
}> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");

  const { supabase } = await createClient(env);
  const [rows, groups, categories, settings] = await Promise.all([
    readAll("products", () =>
      supabase
        .from("products")
        .select(
          "*, product_option_group_links(group_id, sort_order, created_at), combo_items!combo_items_product_id_fkey(combo_id), items:combo_items!combo_items_combo_id_fkey(product_id, quantity, sort_order, created_at), featured_slides(count)",
          { count: "exact" },
        )
        .order("id"),
    ),
    readAll("product_option_groups", () =>
      supabase
        .from("product_option_groups")
        .select("*, product_options(*)", { count: "exact" })
        .order("id"),
    ),
    readPanelCategories(),
    supabase.from("restaurant_settings").select("time_zone").single(),
  ]);

  const products = toPanelProducts(rows, env.url);
  return {
    products,
    optionGroups: toPanelOptionGroups(groups, products, env.url),
    categories,
    timeZone: unwrap("restaurant_settings", settings).time_zone,
  };
}
