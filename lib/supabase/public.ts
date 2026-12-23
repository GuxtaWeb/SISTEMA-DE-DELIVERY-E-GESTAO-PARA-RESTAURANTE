import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const TIMEOUT_MS = 10_000;

/**
 * Cliente do visitante, só para o servidor: sem cookie e sem sessão, para o
 * que ele lê poder ir ao cache e servir a todos.
 */
export function createPublicClient({
  url,
  publishableKey,
}: {
  url: string;
  publishableKey: string;
}) {
  return createClient<Database>(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    // A repetição do cliente esticaria a falha além dos 54 s que o Next dá
    // ao `use cache`; quem lê repete uma vez.
    db: { retry: false },
    global: {
      fetch: (input, init) => {
        const timeout = AbortSignal.timeout(TIMEOUT_MS);
        return fetch(input, {
          ...init,
          // No build, o Next guardaria sozinho no fetch-cache a resposta 200.
          cache: "no-store",
          signal: init?.signal
            ? AbortSignal.any([init.signal, timeout])
            : timeout,
        });
      },
    },
  });
}
