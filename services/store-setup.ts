import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  listSetup,
  type Registered,
  type SetupStep,
} from "@/lib/panel/setup";
import { toDeliveryArea } from "./db/restaurant-rows";

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

/**
 * O que está pronto e o que falta para abrir, como está no banco agora. O
 * administrador lê também o escondido: o filtro é o mesmo das políticas do
 * visitante.
 */
export async function readStoreSetup(supabase: Client): Promise<SetupStep[]> {
  const [settings, categories, visible, products, hours, zones] =
    await Promise.all([
      supabase
        .from("restaurant_settings")
        .select(
          "id, name, phone, address, accepts_pickup, payments, city_cep_ranges, default_fee_cents, default_min_order_cents",
        )
        .single(),
      supabase
        .from("categories")
        .select("is_active")
        .order("is_active", { ascending: false })
        .limit(1),
      supabase
        .from("products")
        .select("id, categories!inner(is_active)")
        .eq("is_active", true)
        .eq("categories.is_active", true)
        .limit(1),
      supabase.from("products").select("id").limit(1),
      supabase.from("business_hours").select("id").limit(1),
      supabase.from("delivery_zones").select("*"),
    ]);

  const answers = [settings, categories, visible, products, hours, zones];
  const failed = answers.find(({ error }) => error)?.error;
  if (failed) {
    // O código vai junto: é por ele que se reconhece a entrada vencida.
    throw Object.assign(
      new Error(`Não deu para ler o cadastro (${failed.code || "sem código"}).`),
      { code: failed.code },
    );
  }
  const row = settings.data!;
  const [category] = categories.data!;

  return listSetup({
    name: row.name,
    phone: row.phone,
    address: row.address,
    categories: registered(category !== undefined, category?.is_active),
    products: registered(products.data!.length > 0, visible.data!.length > 0),
    hasHours: hours.data!.length > 0,
    acceptsPickup: row.accepts_pickup,
    area: toDeliveryArea(row, zones.data!),
    payments: row.payments,
  });
}

/** Para a página do painel, com a sessão de quem entrou. */
export async function readPanelSetup(): Promise<SetupStep[]> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  const { supabase } = await createClient(env);
  return readStoreSetup(supabase);
}

function registered(exists: boolean, isVisible = false): Registered {
  if (!exists) return "none";
  return isVisible ? "visible" : "hidden";
}
