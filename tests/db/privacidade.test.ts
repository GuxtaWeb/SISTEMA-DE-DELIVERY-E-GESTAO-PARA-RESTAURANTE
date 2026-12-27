// Apagar os dados de um cliente contra o banco local: a ação do painel como o navegador a chama
// e o pedido que entra, ou reabre, no mesmo instante. O que some e o que fica está em
// supabase/tests/privacidade.test.sql. Apaga no fim só o que criou.
import { spawn } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { eraseCustomer } from "@/app/admin/(painel)/clientes/actions";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  serviceClient,
  sql,
  userId,
} from "./local-supabase";

/** Os cookies do navegador da vez. */
const jar = vi.hoisted(() => new Map<string, string>());
const fake = vi.hoisted(() => ({ refresh: vi.fn(), getAdmin: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) =>
      value ? jar.set(name, value) : jar.delete(name),
  }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ refresh: fake.refresh }));
// A conferência de verdade, a não ser quando a prova é a do banco.
vi.mock("@/services/auth", async (original) => {
  const auth = await original<typeof import("@/services/auth")>();
  fake.getAdmin.mockImplementation(auth.getAdmin);
  return { ...auth, getAdmin: fake.getAdmin };
});

const service = serviceClient();
const own = { category: randomUUID(), product: randomUUID(), zone: randomUUID() };
const keys: string[] = [];
const phones: string[] = [];
let originalMode: string;
let admin: Awaited<ReturnType<typeof createAccount>>;
let adminId: string;

const newPhone = () => {
  const phone = `119${String(randomInt(1e8)).padStart(8, "0")}`;
  phones.push(phone);
  return phone;
};

/** Dois produtos a 1500, mais 500 de entrega. */
const order = (phone: string) => {
  const key = randomUUID();
  keys.push(key);
  return {
    key,
    seen_total_cents: 3500,
    name: "Pessoa de prova",
    phone,
    fulfillment: "delivery",
    payment: "cash",
    address: { cep: "01999998", street: "Rua de Prova", number: "1", neighborhood: "x" },
    items: [{ product_id: own.product, quantity: 2, note: "sem cebola" }],
  } satisfies Json;
};
const create = (request: Json) => service.rpc("create_order", { request });

type Stored = {
  id: string;
  number: number;
  status: string;
  customer_id: string | null;
  customer_name: string | null;
  personal_data_erased_at: string | null;
};
const stored = (key: string): Stored =>
  JSON.parse(sql(`select to_jsonb(o) from public.orders o where idempotency_key = '${key}';`));
const customerOf = (phone: string) =>
  sql(`select id from public.customers where phone = '${phone}';`);
const setStatus = (key: string, status: "completed" | "pending") =>
  sql(`update public.orders set status = '${status}',
    completed_at = ${status === "completed" ? "now()" : "null"} where idempotency_key = '${key}';`);

/** Um cliente com um pedido já concluído: pode ser apagado. */
async function closedOrder() {
  const phone = newPhone();
  const request = order(phone);
  const { error } = await create(request);
  if (error) throw error;
  setStatus(request.key, "completed");
  return { phone, request, id: customerOf(phone) };
}

const asAdmin = () =>
  `select set_config('request.jwt.claims', '{"sub":"${adminId}","role":"authenticated"}', true);
   set local role authenticated;`;

/** Uma transação aberta em outra conexão: roda `text`, devolve a resposta e segura as travas. */
async function hold(text: string) {
  const psql = spawn(
    "docker",
    "exec -i supabase_db_delivery-restaurante psql -U postgres -d postgres -qAt -v ON_ERROR_STOP=1".split(" "),
  );
  let failure = "";
  psql.stderr.on("data", (chunk) => (failure += chunk));
  const closed = new Promise<void>((resolve, reject) =>
    psql.on("close", (code) => (code === 0 ? resolve() : reject(new Error(failure)))),
  );
  const lines = createInterface({ input: psql.stdout });
  const answer = new Promise<string>((resolve) =>
    lines.on("line", (line) => line.startsWith("resposta:") && resolve(line.slice(9))),
  );
  psql.stdin.write(`begin; ${text}\n`);
  return {
    answer: JSON.parse(await Promise.race([answer, closed.then(() => "null")])),
    /** Só depois de alguém estar mesmo esperando por uma trava desta transação. */
    async release() {
      await vi.waitFor(
        () => expect(sql("select count(*) from pg_locks where not granted;", "supabase_admin")).not.toBe("0"),
        { timeout: 8000, interval: 100 },
      );
      psql.stdin.end("commit;\n");
      await closed;
    },
  };
}

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  originalMode = sql("select operation_mode from public.restaurant_settings;");
  const slug = `privacidade-${randomUUID()}`;
  sql(`begin;
    insert into public.categories (id, slug, name, description, scene)
      values ('${own.category}', '${slug}', 'Categoria de prova', 'Prova', 'brasa');
    insert into public.products (id, category_id, slug, name, description, price_cents)
      values ('${own.product}', '${own.category}', '${slug}', 'Prato de prova', 'Prova', 1500);
    insert into public.delivery_zones (id, name, cep_ranges, fee_cents, min_order_cents)
      values ('${own.zone}', 'Região de prova', '[{"from":"01999998","to":"01999998"}]', 500, 0);
    update public.restaurant_settings set operation_mode = 'open';
    commit;`);
  admin = await createAccount("admin");
  adminId = await userId(admin);

  const { data } = await admin.auth.getSession();
  const env = { url: local.url, publishableKey: local.publishableKey };
  const { supabase } = await createClient(env);
  const { error } = await supabase.auth.setSession(data.session!);
  if (error) throw error;
  // A gravação dos cookies vem de um evento, depois da resposta.
  await vi.waitFor(() => expect(jar.size).toBeGreaterThan(0));
});

afterAll(async () => {
  const list = (values: string[]) => values.map((value) => `'${value}'`).join(",") || "null";
  try {
    sql(`update public.restaurant_settings set operation_mode = '${originalMode}';
      delete from public.orders where idempotency_key in (${list(keys)});
      delete from public.customers where phone in (${list(phones)});
      delete from public.delivery_zones where id = '${own.zone}';
      delete from public.products where id = '${own.product}';
      delete from public.categories where id = '${own.category}';`);
  } finally {
    await deleteAccounts();
    vi.unstubAllEnvs();
  }
});

describe("no mesmo instante", () => {
  test("o pedido que já estava entrando faz recusar", async () => {
    const { phone, id } = await closedOrder();
    const arriving = order(phone);
    const entering = await hold(
      `select 'resposta:' || public.create_order('${JSON.stringify(arriving)}'::jsonb)::text;`,
    );
    expect(entering.answer.result).toBe("created");

    const erasing = admin.rpc("erase_customer", { customer_id: id }).then((answer) => answer);
    await entering.release();

    const { number } = stored(arriving.key);
    expect((await erasing).data).toEqual({ result: "open_orders", numbers: [number] });
    expect(stored(arriving.key)).toMatchObject({ customer_id: id, customer_name: "Pessoa de prova" });
  });

  test("o pedido que chega depois espera e abre um cadastro novo", async () => {
    const { phone, request, id } = await closedOrder();
    const erasing = await hold(
      `${asAdmin()} select 'resposta:' || public.erase_customer('${id}')::text;`,
    );
    expect(erasing.answer).toEqual({ result: "ok" });

    const arriving = order(phone);
    const entering = create(arriving).then((answer) => answer);
    await erasing.release();

    expect((await entering).data).toMatchObject({ result: "created" });
    const fresh = customerOf(phone);
    expect(fresh).not.toBe(id);
    expect(stored(arriving.key)).toMatchObject({ customer_id: fresh, personal_data_erased_at: null });
    expect(stored(request.key)).toMatchObject({ customer_id: null, customer_name: null });
  });

  test("o pedido reaberto na mesma hora faz recusar", async () => {
    const { request, id } = await closedOrder();
    const { id: orderId, number } = stored(request.key);
    const reopening = await hold(
      `${asAdmin()} select 'resposta:' || public.set_order_status('${orderId}', 'completed', 'out')::text;`,
    );
    expect(reopening.answer).toMatchObject({ result: "ok" });

    const erasing = admin.rpc("erase_customer", { customer_id: id }).then((answer) => answer);
    await reopening.release();

    expect((await erasing).data).toEqual({ result: "open_orders", numbers: [number] });
  });

  test("quem reabre depois de apagado é recusado", async () => {
    const { request, id } = await closedOrder();
    const { id: orderId } = stored(request.key);
    const erasing = await hold(
      `${asAdmin()} select 'resposta:' || public.erase_customer('${id}')::text;`,
    );

    const reopening = admin
      .rpc("set_order_status", { order_id: orderId, from_status: "completed", to_status: "out" })
      .then((answer) => answer);
    await erasing.release();

    expect((await reopening).data).toMatchObject({ result: "not_allowed" });
    expect(stored(request.key)).toMatchObject({ status: "completed", customer_id: null });
  });

  test("uma rajada dos dois lados nunca deixa pedido em andamento sem dono", async () => {
    for (let round = 0; round < 5; round++) {
      const { phone, id } = await closedOrder();
      const arriving = [order(phone), order(phone), order(phone)];
      const answers = await Promise.all([
        ...arriving.map(create),
        admin.rpc("erase_customer", { customer_id: id }),
        admin.rpc("erase_customer", { customer_id: id }),
      ]);
      expect(answers.filter(({ error }) => error)).toEqual([]);
      for (const { key } of arriving) {
        expect(stored(key)).toMatchObject({
          status: "pending",
          customer_id: customerOf(phone),
          customer_name: "Pessoa de prova",
        });
      }
    }
  }, 30_000);
});

describe("a ação do painel", () => {
  test("recusa dizendo o pedido em andamento; concluído, apaga", async () => {
    const { phone, request, id } = await closedOrder();
    setStatus(request.key, "pending");

    expect(await eraseCustomer(id)).toEqual({
      ok: false,
      error: expect.stringContaining(`O pedido ${stored(request.key).number} está em andamento`),
    });
    expect(customerOf(phone)).toBe(id);

    setStatus(request.key, "completed");
    expect(await eraseCustomer(id)).toEqual({ ok: true, data: null });
    expect(fake.refresh).toHaveBeenCalledOnce();
    expect(customerOf(phone)).toBe("");

    // De novo, porque a resposta se perdeu: diz que já não está lá.
    expect(await eraseCustomer(id)).toMatchObject({
      ok: false,
      error: expect.stringContaining("não está mais no cadastro"),
    });
  });

  test("quem perdeu o papel é recusado pelo banco, mesmo se a conferência falhar", async () => {
    const { phone, id } = await closedOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    fake.getAdmin.mockResolvedValue({ id: adminId, email: "" });
    await removeRole(admin);

    expect(await eraseCustomer(id)).toEqual({ ok: false, error: SESSION_EXPIRED });
    expect(customerOf(phone)).toBe(id);
  });
});
