import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { PanelSlide } from "@/types/panel";
import { toPanelSlides } from "./db/panel-slide-rows";
import { readAll } from "./db/read";

/** Os slides do banner, desligados também. Com a sessão e sem cache. */
export async function readPanelSlides(): Promise<PanelSlide[]> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");

  const { supabase } = await createClient(env);
  const rows = await readAll("featured_slides", () =>
    supabase
      .from("featured_slides")
      .select("*", { count: "exact" })
      .order("id"),
  );
  return toPanelSlides(rows, env.url);
}
