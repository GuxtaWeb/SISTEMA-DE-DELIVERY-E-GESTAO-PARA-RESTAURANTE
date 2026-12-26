// Provas que não gravam nada, mesmo se uma tranca estiver aberta: rodam também
// contra o banco de verdade (`npm run db:test:remoto`), só com a chave publicável.
import { randomUUID } from "node:crypto";
import { describe, expect, test } from "vitest";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";
import { signUpload } from "./sign-upload";

async function target() {
  // Importado só aqui: ele lê a CLI do banco local, que o remoto não tem.
  if (import.meta.env.MODE !== "remoto") {
    return (await import("./local-supabase")).local;
  }
  const env = getSupabaseEnv();
  if (env) return env;
  throw new Error(
    "Falta preencher NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, no .env.local ou no ambiente.",
  );
}

const { url, publishableKey } = await target();

/** Tabela nova sem classificação não compila. */
const TABLES = {
  business_hours: "pública",
  categories: "pública",
  combo_items: "pública",
  delivery_zones: "pública",
  featured_slides: "pública",
  product_option_group_links: "pública",
  product_option_groups: "pública",
  product_options: "pública",
  products: "pública",
  restaurant_settings: "pública",
  customers: "trancada",
  customer_addresses: "trancada",
  expenses: "trancada",
  orders: "trancada",
  order_items: "trancada",
  order_item_options: "trancada",
  profiles: "trancada",
  rate_limits: "trancada",
} satisfies Record<
  keyof Database["public"]["Tables"],
  "pública" | "trancada"
>;

const all = Object.keys(TABLES) as (keyof typeof TABLES)[];
const open = all.filter((table) => TABLES[table] === "pública");
const locked = all.filter((table) => TABLES[table] === "trancada");

/** Como o visitante: só a chave publicável. */
async function call(path: string, method = "GET", body?: object) {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: { apikey: publishableKey, "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

/** Recusa do banco por falta de permissão, e não lista vazia nem rota fora do ar. */
async function expectDenied(path: string, method?: string, body?: object) {
  const answer = await call(path, method, body);
  expect(
    { status: answer.status, code: answer.body?.code },
    `${method ?? "GET"} ${path}`,
  ).toEqual({ status: 401, code: "42501" });
}

describe("leitura", () => {
  test.each(open)("o visitante lê %s", async (table) => {
    const answer = await call(`/rest/v1/${table}?select=created_at&limit=1`);
    expect(answer.status).toBe(200);
    expect(Array.isArray(answer.body)).toBe(true);
  });

  test.each(locked)("o visitante não lê %s", async (table) => {
    await expectDenied(`/rest/v1/${table}?select=*&limit=1`);
  });

  test.each([
    "delivery_zones?select=name,orders(customer_name)",
    "products?select=name,order_items(name)",
    "product_options?select=name,order_item_options(name)",
  ])("o visitante não alcança o pedido por %s", async (query) => {
    await expectDenied(`/rest/v1/${query}`);
  });

  test.each([
    "select=pix_key",
    "select=pix_name",
    "select=pix_city",
    "select=pix_key_type",
    "select=*",
    "select=id&pix_key=not.is.null",
    "select=id&pix_name=like.A*",
    "select=id&order=pix_city",
  ])("o visitante não alcança o Pix por %s", async (query) => {
    await expectDenied(`/rest/v1/restaurant_settings?${query}`);
  });
});

describe("escrita", () => {
  /** Não alcança linha nenhuma: se a tranca estiver aberta, nada muda. */
  const nothing = "created_at=lt.1970-01-01";

  test.each(all)("o visitante não muda, apaga nem cria em %s", async (table) => {
    const path = `/rest/v1/${table}`;
    await expectDenied(`${path}?${nothing}`, "PATCH", {
      created_at: "2000-01-01T00:00:00Z",
    });
    await expectDenied(`${path}?${nothing}`, "DELETE");
    // Sem as colunas obrigatórias, nada é gravado. restaurant_settings tem
    // padrão em todas: o `id` falso é recusado pelo check.
    await expectDenied(
      path,
      "POST",
      table === "restaurant_settings" ? { id: false } : {},
    );
  });

  test("o visitante não muda preço", async () => {
    await expectDenied(`/rest/v1/products?${nothing}`, "PATCH", {
      price_cents: 1,
    });
  });

  test("o visitante não chama o contador de tentativas", async () => {
    // Limite 0 é inválido: mesmo com a função aberta, nada seria contado.
    await expectDenied("/rest/v1/rpc/hit_rate_limit", "POST", {
      rate_key: "0".repeat(64),
      max_hits: 0,
      window_seconds: 60,
    });
  });
});

describe("contas", () => {
  test("o cadastro e a entrada anônima estão desligados", async () => {
    const { status, body } = await call("/auth/v1/settings");

    expect(status).toBe(200);
    expect(body.disable_signup).toBe(true);
    expect(body.external.anonymous_users).toBe(false);
  });

  test("a chave publicável não lista as contas", async () => {
    const { status, body } = await call("/auth/v1/admin/users");

    expect([401, 403]).toContain(status);
    expect(body.users).toBeUndefined();
  });
});

describe("fotos", () => {
  test("o visitante não lista o bucket", async () => {
    for (const prefix of ["", "products"]) {
      const answer = await call("/storage/v1/object/list/cardapio", "POST", {
        prefix,
      });
      expect(answer, prefix).toEqual({ status: 200, body: [] });
    }
  });

  test("o visitante não consegue um endereço de envio", async () => {
    const answer = await signUpload(
      url,
      { apikey: publishableKey },
      `prova-${randomUUID()}.webp`,
    );

    expect(answer.body).toMatchObject({
      statusCode: "403",
      message: "new row violates row-level security policy",
    });
  });
});
