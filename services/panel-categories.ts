import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { PanelCategory } from "@/types/panel";
import { sortRows } from "./db/shared-rows";

/**
 * As categorias do painel, escondidas também: quem decide o que volta é a RLS.
 * Sem cache.
 */
export async function readPanelCategories(): Promise<PanelCategory[]> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");

  const { supabase } = await createClient(env);
  // Contadas pelo banco: trazer os produtos pararia no limite de linhas da API.
  const { data, error } = await supabase
    .from("categories")
    .select("*, products(count), featured_slides(count)")
    .is("featured_slides.product_id", null);
  if (error) throw new Error(`categories: ${error.message}`);

  return sortRows(data).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    sceneId: row.scene,
    isActive: row.is_active,
    productCount: row.products[0].count,
    slideCount: row.featured_slides[0].count,
  }));
}
