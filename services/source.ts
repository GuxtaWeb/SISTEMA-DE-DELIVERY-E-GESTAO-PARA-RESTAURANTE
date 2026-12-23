import { brand } from "@/config/brand";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** De onde a loja lê: o banco; null é a demonstração. */
export function getSource() {
  const env = getSupabaseEnv();
  // Sem isso, a loja de verdade mostraria pratos e preços inventados.
  if (!env && !brand.isProvisional) {
    throw new Error(
      "Falta o banco: com isProvisional false, a loja não mostra a demonstração.",
    );
  }
  return env;
}
