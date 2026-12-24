import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { DeliveryArea } from "@/types/restaurant";
import { toDeliveryArea } from "./db/restaurant-rows";

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

/** A loja entrega enquanto há uma região ativa. Lança o erro do banco. */
export async function hasActiveZone(supabase: Client): Promise<boolean> {
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("id")
    .eq("is_active", true)
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

/** Sem retirada e sem outra ativa: tirar esta deixaria a loja sem vender. */
export async function isLastDelivery(
  supabase: Client,
  id: string,
): Promise<boolean> {
  const settings = await supabase
    .from("restaurant_settings")
    .select("accepts_pickup")
    .single();
  if (settings.error) throw settings.error;
  if (settings.data.accepts_pickup) return false;

  const { data, error } = await supabase
    .from("delivery_zones")
    .select("id")
    .eq("is_active", true);
  if (error) throw error;
  // O banco devolve em minúsculas e aceita o id de qualquer jeito.
  return data.length === 1 && data[0].id === id.toLowerCase();
}

/**
 * A entrega como o painel a mostra, com as regiões desativadas também: quem
 * decide o que volta é a RLS. Sem cache.
 */
export async function readPanelZones(): Promise<{
  area: DeliveryArea;
  acceptsPickup: boolean;
}> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");

  const { supabase } = await createClient(env);
  const [settings, zones] = await Promise.all([
    supabase
      .from("restaurant_settings")
      .select(
        "id, accepts_pickup, city_cep_ranges, default_fee_cents, default_min_order_cents",
      )
      .single(),
    supabase.from("delivery_zones").select("*"),
  ]);
  const error = settings.error ?? zones.error;
  if (error || !settings.data || !zones.data) {
    throw new Error(`Não deu para ler as regiões (${error?.code}).`);
  }

  return {
    area: toDeliveryArea(settings.data, zones.data),
    acceptsPickup: settings.data.accepts_pickup,
  };
}
