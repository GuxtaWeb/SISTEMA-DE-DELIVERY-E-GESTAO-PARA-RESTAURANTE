import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "./env";

export const sessionCookieOptions = {
  // O navegador não precisa ler a sessão: script injetado não a leva.
  httpOnly: true,
  sameSite: "lax" as const,
  // Só em produção: o servidor de desenvolvimento é http.
  secure: process.env.NODE_ENV === "production",
};

/** O que falta para entrar. As mensagens só citam nomes de variáveis. */
export function reportClosed(problem: unknown) {
  console.error("Entrada do painel desligada.", (problem as Error).message);
}

/** As variáveis públicas do banco; null, com o que falta no registro. */
export function readPublicEnv() {
  try {
    const env = getSupabaseEnv();
    if (env) return env;
    throw new Error(
      "Falta preencher NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  } catch (error) {
    reportClosed(error);
    return null;
  }
}

/**
 * Rede ou servidor fora do ar: não dá para saber quem é. Recusa (sessão vencida,
 * token inválido) vem com status 4xx e não entra aqui.
 */
export function isAuthUnavailable(error: unknown) {
  const { status } = error as { status?: number };
  return isAuthRetryableFetchError(error) || !status || status >= 500;
}

/** Renova a sessão no proxy, o único ponto que grava cookie antes da página. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const env = readPublicEnv();
  if (!env) return { response, isSignedOut: true };

  try {
    const supabase = createServerClient<Database>(env.url, env.publishableKey, {
      cookieOptions: sessionCookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          for (const { name, value } of list) request.cookies.set(name, value);
          // Refeita para a página receber o cookie novo.
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) {
            response.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    });
    // Nada entre o cliente e esta chamada: é ela que renova a sessão.
    const { data, error } = await supabase.auth.getClaims();
    // Sem conseguir conferir não é ter saído: a página confere por si.
    const isUnknown = Boolean(error) && isAuthUnavailable(error);

    return { response, isSignedOut: !isUnknown && !data?.claims };
  } catch (error) {
    // Só o código: a mensagem de um erro qualquer pode trazer dados.
    const code = (error as { code?: string }).code ?? "";
    console.error("Não foi possível conferir a sessão do painel.", code);
    return { response, isSignedOut: false };
  }
}
