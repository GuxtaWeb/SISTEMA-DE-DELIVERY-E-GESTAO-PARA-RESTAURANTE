import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSecretClient, getSecretKey } from "@/lib/supabase/secret";

/**
 * Conta uma tentativa de quem chamou e diz se ainda pode seguir. Null é quando
 * não deu para contar. Siga só com true: sem contagem, a senha poderia ser
 * testada à vontade.
 */
export async function canProceed(
  prefix: string,
  { maxHits, windowSeconds }: { maxHits: number; windowSeconds: number },
): Promise<boolean | null> {
  try {
    const env = getSupabaseEnv();
    if (!env) return null;

    // O último da lista é o que o servidor da borda pôs; o resto é de quem pede.
    const forwarded = (await headers()).get("x-forwarded-for") ?? "";
    const ip = forwarded.split(",").at(-1)?.trim() ?? "";
    // Com HMAC, o banco não guarda o IP nem algo que se descubra por tentativa.
    const key = createHmac("sha256", getSecretKey())
      .update(`${prefix}:${ip}`)
      .digest("hex");

    const { data, error } = await createSecretClient(env.url).rpc(
      "hit_rate_limit",
      { rate_key: key, max_hits: maxHits, window_seconds: windowSeconds },
    );
    if (error) {
      console.error("Não foi possível contar a tentativa.", error.code);
      return null;
    }
    return data;
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    console.error("Não foi possível contar a tentativa.", code);
    return null;
  }
}
