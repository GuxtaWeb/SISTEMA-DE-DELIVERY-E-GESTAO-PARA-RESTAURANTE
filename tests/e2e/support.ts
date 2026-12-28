// Apoio dos testes de ponta a ponta. Só fala com o banco deste computador.
import { createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import {
  test as base,
  expect,
  type Browser,
  type BrowserContextOptions,
  type Locator,
  type Page,
} from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { isLocal, sql } from "@/scripts/local-db.cjs";
import type { Database } from "@/types/database";

export { expect, sql };

const baseURL = process.env.E2E_BASE_URL ?? "";
const clockFile = process.env.E2E_CLOCK_FILE ?? "";
const local = {
  url: process.env.E2E_DB_URL ?? "",
  publishableKey: process.env.E2E_DB_PUBLISHABLE_KEY ?? "",
  secretKey: process.env.E2E_DB_SECRET_KEY ?? "",
};
if (!isLocal(local.url) || !isLocal(baseURL) || !clockFile) {
  throw new Error("Só rodam pelo npm run e2e, com o banco deste computador.");
}

const connect = (key: string) =>
  createClient<Database>(local.url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Sem sessão: o que o visitante da loja alcança. */
export const visitorClient = () => connect(local.publishableKey);

/** Começo do nome de tudo o que é criado: é por ele que se apaga. */
const PREFIX = "Ponta a ponta";
export const CEP = "12345-000";
export const CUSTOMER = `${PREFIX} Cliente`;

/** Adianta (ou atrasa, com negativo) o relógio do servidor da loja. */
export async function shiftServer(ms: number) {
  writeFileSync(clockFile, String(ms));
  // O servidor relê o arquivo a cada 200 ms.
  await new Promise((resolve) => setTimeout(resolve, 500));
}

/**
 * Pelo botão do painel, que também renova as páginas prontas da loja. Quem fecha abre de
 * novo no fim: pelo banco, a loja continuaria achando que está fechada.
 */
export async function chooseMode(
  panel: Page,
  choice: "Abrir agora" | "Fechar agora",
) {
  await panel
    .getByRole("button", { name: /Abrir ou fechar a loja/ })
    .filter({ visible: true })
    .click();
  await panel.getByText(choice).click();
  await expect
    .poll(() => sql("select operation_mode from public.restaurant_settings;"))
    .toBe(choice === "Abrir agora" ? "open" : "closed");
  await expect(panel.getByRole("dialog", { name: "Abrir ou fechar a loja" })).toHaveCount(0);
}

function clean(ip: string) {
  const keys = ["login", "pedido"].map((prefix) => {
    const hmac = createHmac("sha256", local.secretKey);
    return `'${hmac.update(`${prefix}:${ip}`).digest("hex")}'`;
  });
  writeFileSync(clockFile, "0");
  sql(`delete from public.orders where customer_name like '${PREFIX} %';
    delete from public.customers where name like '${PREFIX} %';
    delete from public.products where name like '${PREFIX} %';
    delete from auth.users where email like 'ponta-%@example.com';
    delete from public.rate_limits where key in (${keys.join(", ")});
    update public.restaurant_settings set operation_mode = 'open', accepts_pickup = true;`);
}

export async function createAccount(role?: "admin") {
  const service = connect(local.secretKey);
  const email = `ponta-${randomUUID()}@example.com`;
  const password = randomBytes(24).toString("base64url");
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  if (role) {
    const { error } = await service
      .from("profiles")
      .insert({ id: data.user.id, role });
    if (error) throw error;
  }
  return { email, password };
}

/** Os mesmos cookies que a entrada do painel gravaria. */
async function sessionCookies(role?: "admin") {
  const jar = new Map<string, string>();
  const client = createServerClient(local.url, local.publishableKey, {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await client.auth.signInWithPassword(
    await createAccount(role),
  );
  if (error) throw error;
  return Array.from(jar, ([name, value]) => ({
    name,
    value,
    url: baseURL,
    httpOnly: true,
    sameSite: "Lax" as const,
  }));
}

/** Outra pessoa, com cookies só dela, já dentro do painel. */
export async function openPanel(
  browser: Browser,
  { role = "admin", ...options }: BrowserContextOptions & { role?: "admin" | "none" } = {},
) {
  const context = await browser.newContext(options);
  await context.addCookies(
    await sessionCookies(role === "admin" ? role : undefined),
  );
  return context.newPage();
}

/** Espera o React assumir a página: o toque dado antes disso se perde. */
export async function untilReady(target: Locator) {
  await expect
    .poll(() => target.evaluate((node) => Object.keys(node).some((key) => key.startsWith("__react"))))
    .toBe(true);
}

export type Product = { name: string; slug: string; id: string };
export const PRICE_CENTS = 4550;

/**
 * O Next deixa por um instante, escondida, uma cópia da página que chegou depois:
 * daí o `visible`. Pela tela: é salvar no painel que faz a loja mostrar o produto.
 */
export async function createProduct(panel: Page): Promise<Product> {
  const name = `${PREFIX} ${randomBytes(3).toString("hex")}`;
  await panel.goto("/admin/produtos/novo");
  const nameField = panel.getByLabel("Nome", { exact: true }).filter({ visible: true });
  await untilReady(nameField);
  await nameField.fill(name);
  await panel.getByLabel("Descrição").filter({ visible: true }).fill("Criado por um teste.");
  await panel.getByRole("combobox", { name: "Categoria" }).filter({ visible: true }).click();
  await panel.getByRole("option", { name: "Lanches" }).click();
  await panel.getByRole("textbox", { name: "Preço", exact: true }).filter({ visible: true }).fill("45,50");
  await panel.getByRole("button", { name: "Criar produto" }).click();
  await expect(panel).toHaveURL(/\/admin\/produtos$/);
  const row = sql(`select id || '|' || slug from public.products where name = '${name}';`);
  const [id, slug] = row.split("|");
  return { name, id, slug };
}

export async function addToCart(page: Page, { slug, name }: Product) {
  await page.goto(`/produto/${slug}`);
  const add = page.getByRole("button", { name: /^Adicionar\s*R\$/ });
  await untilReady(add);
  await add.click();
  await expect(page.getByText(/no carrinho/).first()).toBeAttached();
  await page.goto("/checkout");
  await expect(page.getByRole("region", { name: "Confira o pedido" })).toContainText(name);
}

type Purchase = {
  receiving: "delivery" | "pickup";
  payment: "Pix" | "Dinheiro";
  cep?: string;
};

export async function fillCheckout(
  page: Page,
  { receiving, payment, cep = CEP }: Purchase,
) {
  await page.getByLabel("Nome", { exact: true }).fill(CUSTOMER);
  await page.getByLabel("Telefone com DDD").fill("11 90000-0000");
  if (receiving === "delivery") {
    await page.getByRole("radio", { name: /Entrega/ }).check({ force: true });
    await page.getByLabel("CEP").fill(cep);
    await page.getByLabel("Rua").fill("Rua do Teste");
    await page.getByLabel("Número").fill("10");
    await page.getByLabel("Bairro").fill("Centro");
  } else {
    await page.getByRole("radio", { name: /Retirar no balcão/ }).check({ force: true });
  }
  await page.getByRole("radio", { name: payment }).check({ force: true });
}

export const sendButton = (page: Page) =>
  page.getByRole("button", { name: "Finalizar pedido" });

/** O pedido da página em que o cliente está. */
export async function readPlaced(page: Page) {
  await expect(page).toHaveURL(/\/pedido\/[0-9a-f-]{36}$/, { timeout: 20_000 });
  const token = page.url().split("/").at(-1)!;
  const row = sql(`select id || '|' || number from public.orders where public_token = '${token}';`);
  const [id, number] = row.split("|");
  return { token, id, number };
}

export const countOrders = (productId: string) =>
  Number(
    sql(`select count(distinct order_id) from public.order_items where product_id = '${productId}';`),
  );

/** Pedido pronto no banco, para testes que não são sobre comprar. */
export function insertOrder({
  status = "pending",
  completedAt,
}: { status?: "pending" | "completed"; completedAt?: Date } = {}) {
  const at = completedAt ? `'${completedAt.toISOString()}'` : "null";
  const created = completedAt
    ? `'${new Date(completedAt.getTime() - 60_000).toISOString()}'`
    : "now()";
  return sql(`with made as (
      insert into public.orders (idempotency_key, customer_name, customer_phone,
        fulfillment, subtotal_cents, discount_cents, delivery_fee_cents, total_cents,
        payment_method, status, completed_at, created_at)
      values (gen_random_uuid(),
        '${CUSTOMER}', '11900000000', 'pickup', 1000, 0, 0, 1000, 'cash', '${status}', ${at}, ${created})
      returning id)
    insert into public.order_items (order_id, name, unit_price_cents, unit_discount_cents, quantity)
    select id, 'Item do teste', 1000, 0, 1 from made returning order_id;`);
}

export const orderRow = (page: Page, id: string) =>
  page.locator(`[data-order="${id}"]:visible`);

/**
 * O último vai pelo painel: é salvar nele que renova a página inicial, já pronta. Os
 * outros, pelo banco.
 */
async function showSlides(browser: Browser, [last, ...others]: string[], isActive: boolean) {
  const list = others.map((id) => `'${id}'`).join(", ");
  if (list) sql(`update public.featured_slides set is_active = ${isActive} where id in (${list});`);
  const panel = await openPanel(browser);
  await panel.goto("/admin/promocoes/banner");
  const toggle = panel
    .getByRole("group")
    .filter({ has: panel.locator(`a[href$="${last}"]`) })
    .getByRole("switch")
    .filter({ visible: true });
  await untilReady(toggle);
  const answer = panel.waitForResponse((response) => response.request().method() === "POST");
  await toggle.click();
  await (await answer).finished();
  expect(sql(`select is_active from public.featured_slides where id = '${last}';`)).toBe(
    isActive ? "t" : "f",
  );
  await panel.context().close();
}

/** Quanto a página passa da largura da tela. */
export const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

export const test = base.extend<{ ip: string; tidy: void; opening: Locator }>({
  // Cada teste com o seu: os limites de tentativas contam por endereço.
  ip: async ({}, provide) => {
    await provide(`10.77.${randomInt(256)}.${randomInt(1, 255)}`);
  },
  extraHTTPHeaders: async ({ ip }, provide) => {
    await provide({ "x-forwarded-for": ip });
  },
  tidy: [
    async ({ ip }, provide) => {
      await provide();
      clean(ip);
    },
    { auto: true },
  ],
  // Só para quem pede: a loja fica sem banner, e a página inicial mostra a abertura.
  opening: async ({ page, browser }, provide) => {
    const slides = sql("select id from public.featured_slides where is_active;").split("\n");
    try {
      await showSlides(browser, slides, false);
      await provide(
        page.getByRole("region", { name: "Destaques da casa" }).filter({ visible: true }),
      );
    } finally {
      await showSlides(browser, slides, true);
    }
  },
});
