import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSecretKey } from "@/lib/supabase/secret";
import { createClient } from "@/lib/supabase/server";
import {
  isAuthUnavailable,
  readPublicEnv,
  reportClosed,
} from "@/lib/supabase/session";
import type { LoginForm } from "@/lib/validations/login";
import { canProceed } from "./rate-limit";

export type SignInResult =
  | "ok"
  | "mismatch"
  | "blocked"
  | "closed"
  | "unavailable";

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

const LOGIN_LIMIT = { maxHits: 10, windowSeconds: 15 * 60 };
/**
 * O Supabase responde mais rápido quando o e-mail não existe. Com um piso, o
 * tempo não conta quem tem conta.
 */
const MIN_ANSWER_MS = 500;

/** Além das públicas, entrar exige a chave secreta: é ela que conta as tentativas. */
function readLoginEnv() {
  const env = readPublicEnv();
  try {
    getSecretKey();
    return env;
  } catch (error) {
    reportClosed(error);
    return null;
  }
}

/** Nunca o erro inteiro: a mensagem pode trazer e-mail ou token. */
function report(message: string, error: unknown) {
  const { code, status } = (error ?? {}) as { code?: string; status?: number };
  console.error(message, { code, status });
}

/** O papel vem do banco, com o token da própria pessoa. */
function readProfile(supabase: Client, id: string) {
  return supabase.from("profiles").select("role").eq("id", id).maybeSingle();
}

/** Só este aparelho; a falha não muda a resposta de quem chamou. */
async function endSession(supabase: Client) {
  const failed = "Não foi possível encerrar a sessão.";
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) report(failed, error);
  } catch (error) {
    report(failed, error);
  }
}

export function isLoginOpen(): boolean {
  return readLoginEnv() !== null;
}

export async function signIn(login: LoginForm): Promise<SignInResult> {
  const [result] = await Promise.all([checkLogin(login), sleep(MIN_ANSWER_MS)]);
  return result;
}

async function checkLogin({
  email,
  password,
}: LoginForm): Promise<SignInResult> {
  const env = readLoginEnv();
  if (!env) return "closed";
  // Antes da senha: a tentativa conta mesmo que o resto falhe.
  const allowed = await canProceed("login", LOGIN_LIMIT);
  if (!allowed) return allowed === null ? "unavailable" : "blocked";

  let opened: Client | undefined;
  try {
    // Os cookies ficam retidos até o papel ser conferido.
    const { supabase, saveCookies } = await createClient(env, {
      holdCookies: true,
    });
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      report("O login foi recusado.", error);
      if (error.status === 429) return "blocked";
      // Sem status ou 0 é rede. O resto não revela se a conta existe.
      return !error.status || error.status >= 500 ? "unavailable" : "mismatch";
    }

    opened = supabase;
    const profile = await readProfile(supabase, data.user.id);
    if (profile.error) {
      report("Não foi possível ler o papel da conta.", profile.error);
      await endSession(supabase);
      return "unavailable";
    }
    if (profile.data?.role !== "admin") {
      await endSession(supabase);
      return "mismatch";
    }

    saveCookies();
    return "ok";
  } catch (error) {
    report("Não foi possível conferir a entrada.", error);
    if (opened) await endSession(opened);
    return "unavailable";
  }
}

export async function signOut(): Promise<void> {
  const env = readPublicEnv();
  if (!env) return;
  const { supabase } = await createClient(env);
  await endSession(supabase);
}

/** Null é "não é administrador". Lança o que impediu de conferir. */
async function findAdmin(env: { url: string; publishableKey: string }) {
  const { supabase } = await createClient(env);
  const { data, error } = await supabase.auth.getClaims();
  if (error && isAuthUnavailable(error)) throw error;
  if (!data?.claims) return null;

  const { sub: id, email = "" } = data.claims;
  const profile = await readProfile(supabase, id);
  if (profile.error) {
    // 401 é o banco recusando a sessão, não uma falha dele.
    if (profile.status === 401) return null;
    throw profile.error;
  }
  return profile.data?.role === "admin" ? { id, email } : null;
}

/**
 * Lança quando não dá para conferir (banco ou rede fora): quem chama não mostra
 * nem muda nada, mas também não manda a pessoa para a entrada.
 */
export async function getAdmin(): Promise<{
  id: string;
  email: string;
} | null> {
  // Sem isto, um build sem as variáveis deixaria o desvio pronto para sempre.
  await connection();
  const env = readPublicEnv();
  if (!env) return null;

  const failed = "Não foi possível conferir quem está no painel.";
  try {
    return await findAdmin(env);
  } catch (error) {
    report(failed, error);
    // Erro novo: o original pode trazer e-mail ou token.
    throw new Error(failed);
  }
}

export async function requireAdmin() {
  return (await getAdmin()) ?? redirect("/admin/login");
}
