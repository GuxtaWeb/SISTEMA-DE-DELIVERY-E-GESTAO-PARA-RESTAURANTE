import "server-only";
import { localDay } from "@/lib/orders/day";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { PanelOrders } from "@/types/order";
import { readPanelRows } from "./db/orders";
import { getRestaurant } from "./restaurant";

/**
 * Os pedidos que o painel mostra, lidos com a sessão do administrador: quem
 * decide o que volta é a RLS. Sem cache: cada chamada vai ao banco.
 */
export async function readPanelOrders({
  day,
  keep,
}: {
  day?: string;
  keep?: number;
}): Promise<PanelOrders> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");

  const { operation } = await getRestaurant();
  const { timeZone } = operation;
  const { supabase } = await createClient(env);
  const today = localDay(new Date(), timeZone);
  // Dia que ainda não chegou é hoje.
  const shown = day && day < today ? day : today;
  const orders = await readPanelRows(supabase, {
    day: shown,
    today,
    timeZone,
    keep,
  });

  return { orders, timeZone, day: shown, today, operation };
}
