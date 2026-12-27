import { brand } from "@/config/brand";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** De onde a loja lê: o banco; null é a demonstração. */
export function getSource() {
  const env = getSupabaseEnv();
  // Sem isso, a loja de verdade mostraria pratos e preços inventados. O endereço
  // de teste e as checagens do GitHub não têm banco: ali é a demonstração.
  const isLive = process.env.VERCEL_ENV === "production";
  if (!env && isLive && !brand.isProvisional) {
    throw new Error(
      "Falta o banco: com isProvisional false, a loja publicada não mostra a demonstração.",
    );
  }
  return env;
}
