import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const KEY_NAME = "SUPABASE_SECRET_KEY";

/** Único leitor da chave secreta. O erro nunca repete o valor. */
export function getSecretKey(): string {
  const key = process.env.SUPABASE_SECRET_KEY?.trim() ?? "";

  if (!key) throw new Error(`Falta preencher ${KEY_NAME}.`);
  if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error(
      `${KEY_NAME} precisa ser a chave secreta, que começa com sb_secret_.`,
    );
  }
  return key;
}

/** Cliente que passa por cima da RLS: só para o que a pessoa não pode fazer. */
export function createSecretClient(url: string) {
  return createClient<Database>(url, getSecretKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
