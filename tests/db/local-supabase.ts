// O Supabase local para os testes. Nada daqui imprime chave nem a saída da CLI.
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { cleanEnv, SUPABASE_CLI } from "@/scripts/db.mjs";
import type { Database } from "@/types/database";

function readStatus() {
  const { status, stdout } = spawnSync(
    process.execPath,
    [SUPABASE_CLI, "status", "--output", "json", "--agent", "no"],
    { env: cleanEnv(process.env), encoding: "utf8" },
  );
  try {
    const found = status === 0 ? JSON.parse(stdout) : {};
    const { API_URL, PUBLISHABLE_KEY, SECRET_KEY } = found;
    if (API_URL && PUBLISHABLE_KEY && SECRET_KEY) {
      return {
        url: String(API_URL),
        publishableKey: String(PUBLISHABLE_KEY),
        secretKey: String(SECRET_KEY),
      };
    }
  } catch {
    // O erro do JSON repetiria a saída.
  }
  throw new Error(
    "Não achei o banco local: ligue o banco com npm run db:start.",
  );
}

export const local = readStatus();

const connect = (key: string) =>
  createClient<Database>(local.url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Sem sessão: o que o visitante da loja alcança. */
export const visitorClient = () => connect(local.publishableKey);

/** Chave secreta: só para preparar e limpar os testes. */
export const serviceClient = () => connect(local.secretKey);

const accounts: string[] = [];

/** Conta temporária, já com a sessão aberta. */
export async function createAccount(role?: "admin") {
  const service = serviceClient();
  const email = `teste-${randomUUID()}@example.com`;
  const password = randomBytes(24).toString("base64url");

  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  accounts.push(data.user.id);

  if (role) {
    const profile = { id: data.user.id, role };
    const { error } = await service.from("profiles").insert(profile);
    if (error) throw error;
  }

  const client = visitorClient();
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  return client;
}

export async function deleteAccounts() {
  const service = serviceClient();
  for (const id of accounts.splice(0)) {
    const { error } = await service.auth.admin.deleteUser(id);
    if (error) throw error;
  }
}
