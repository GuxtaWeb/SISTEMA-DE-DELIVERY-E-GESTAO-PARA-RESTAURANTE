import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { sessionCookieOptions } from "./session";

type Cookie = { name: string; value: string; options: CookieOptions };

/**
 * Cliente de quem está navegando: a RLS vale. Com `holdCookies`, a sessão só é
 * gravada se alguém chamar `saveCookies`.
 */
export async function createClient(
  env: { url: string; publishableKey: string },
  { holdCookies = false } = {},
) {
  const store = await cookies();
  const held: Cookie[] = [];
  const write = (list: Cookie[]) => {
    for (const { name, value, options } of list) {
      store.set(name, value, options);
    }
  };

  const supabase = createServerClient<Database>(env.url, env.publishableKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        if (holdCookies) {
          held.push(...list);
          return;
        }
        try {
          write(list);
        } catch {
          // Server Component não grava cookie; o proxy já renovou a sessão.
        }
      },
    },
  });

  return { supabase, saveCookies: () => write(held) };
}
