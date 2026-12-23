// O Supabase local para os testes. Nada daqui imprime chave nem a saída da CLI.
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { readStatus } from "@/scripts/db.mjs";
import type { Database } from "@/types/database";

export const local = readStatus();

const connect = (key: string) =>
  createClient<Database>(local.url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Sem sessão: o que o visitante da loja alcança. */
export const visitorClient = () => connect(local.publishableKey);

/** Chave secreta: só para preparar e limpar os testes. */
export const serviceClient = () => connect(local.secretKey);

/** Direto no Postgres do banco local, para o que a API não deixa ninguém fazer. */
export function sql(text: string, user = "postgres") {
  const { status, stdout, stderr } = spawnSync(
    "docker",
    `exec -i supabase_db_delivery-restaurante psql -U ${user} -d postgres -qAt -v ON_ERROR_STOP=1`.split(" "),
    { input: text, encoding: "utf8" },
  );
  if (status !== 0) throw new Error(`O SQL de teste falhou. ${stderr ?? ""}`);
  return stdout.trim();
}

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

export async function userId(client: ReturnType<typeof visitorClient>) {
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  return data.user.id;
}

/** Tira o papel e mantém a sessão de quando a conta era de administrador. */
export async function removeRole(client: ReturnType<typeof visitorClient>) {
  const { error } = await serviceClient()
    .from("profiles")
    .update({ role: "none" })
    .eq("id", await userId(client));
  if (error) throw error;
}

export async function deleteAccounts() {
  const service = serviceClient();
  for (const id of accounts.splice(0)) {
    const { error } = await service.auth.admin.deleteUser(id);
    if (error) throw error;
  }
}
