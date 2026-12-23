"use server";

import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "./auth";

/**
 * Token de curta duração para o painel escutar o canal privado. Só o de acesso: o de
 * renovação fica no cookie.
 */
export async function getRealtimeToken(): Promise<{
  token: string;
  expiresAt: number;
}> {
  await requireAdmin();
  const { supabase } = await createClient(getSupabaseEnv()!);
  // Renova sozinho quando está para vencer.
  const { data } = await supabase.auth.getSession();
  const { access_token: token, expires_at: expiresAt } = data.session ?? {};
  if (!token || !expiresAt) throw new Error("Sem sessão.");
  return { token, expiresAt };
}
