// A ação do checkout de verdade contra o banco local, e a leitura do que ela gravou.
// Só o que o Next daria é falso: os cabeçalhos do pedido.
import { createHmac, randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { placeOrder } from "@/app/(store)/checkout/actions";
import { readOrder } from "@/app/(store)/pedido/[id]/read-order";
import type { OrderRequest, PlaceOrderResult } from "@/types/checkout";
import { local, serviceClient, sql } from "./local-supabase";

// IP sorteado: a contagem de tentativas deste arquivo não soma com a de ninguém.
const ip = vi.hoisted(
  () => `203.0.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}`,
);
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": ip }),
  cookies: async () => ({ getAll: () => [] }),
}));

const own = { category: randomUUID(), product: randomUUID(), zone: randomUUID() };
const slug = `finalizar-${randomUUID()}`;
const keys: string[] = [];
const phones: string[] = [];
let originalMode: string;

/** Dois pratos a 1500, mais 500 de entrega. */
function order(changes: Partial<OrderRequest> = {}, note = ""): OrderRequest {
  const key = randomUUID();
  const phone = `119${String(randomInt(1e8)).padStart(8, "0")}`;
  keys.push(key);
  phones.push(phone);
  return {
    key,
    seenTotalCents: 3500,
    details: {
      name: "Pessoa de prova",
      phone,
      // CEP com faixa de largura zero: nenhuma região da demonstração é mais estreita.
      address: {
        cep: "01999997",
        street: "Rua de Prova",
        number: "1",
        neighborhood: "Bairro de prova",
        complement: "",
        reference: "",
      },
      payment: "cash",
      changeForCents: null,
    },
    items: [{ productId: own.product, quantity: 2, note, options: [] }],
    ...changes,
  };
}

const stored = (key: string) =>
  Number(sql(`select count(*) from public.orders where idempotency_key = '${key}';`));

function tokenOf(result: PlaceOrderResult): string {
  if (!("token" in result)) throw new Error(`Não gravou: ${result.result}.`);
  return result.token;
}

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  vi.stubEnv("SUPABASE_SECRET_KEY", local.secretKey);
  originalMode = sql("select operation_mode from public.restaurant_settings;");
  sql(`begin;
    insert into public.categories (id, slug, name, description, scene)
      values ('${own.category}', '${slug}', 'Categoria de prova', 'Prova', 'brasa');
    insert into public.products (id, category_id, slug, name, description, price_cents)
      values ('${own.product}', '${own.category}', '${slug}', 'Prato de prova', 'Prova', 1500);
    insert into public.delivery_zones (id, name, cep_ranges, fee_cents, min_order_cents)
      values ('${own.zone}', 'Região de prova', '[{"from":"01999997","to":"01999997"}]', 500, 0);
    update public.restaurant_settings set operation_mode = 'open';
    commit;`);
});

afterAll(async () => {
  vi.unstubAllEnvs();
  const list = (values: string[]) => values.map((value) => `'${value}'`).join(",") || "null";
  sql(`update public.restaurant_settings set operation_mode = '${originalMode}';
    delete from public.orders where idempotency_key in (${list(keys)});
    delete from public.customers where phone in (${list(phones)});
    delete from public.delivery_zones where id = '${own.zone}';
    delete from public.products where id = '${own.product}';
    delete from public.categories where id = '${own.category}';`);
  const limit = createHmac("sha256", local.secretKey).update(`pedido:${ip}`).digest("hex");
  const { error } = await serviceClient().from("rate_limits").delete().eq("key", limit);
  if (error) throw error;
});

describe("finalizar pelo servidor da loja", () => {
  test("total e preço adulterados não gravam nem valem", async () => {
    const request = order({ seenTotalCents: 1 });
    const tampered = {
      ...request,
      totalCents: 1,
      items: request.items.map((item) => ({ ...item, priceCents: 1 })),
    };

    expect(await placeOrder(tampered)).toEqual({ result: "total_changed", totalCents: 3500 });
    expect(stored(request.key)).toBe(0);

    const token = tokenOf(await placeOrder({ ...tampered, seenTotalCents: 3500 }));
    expect(await readOrder(token)).toMatchObject({ subtotalCents: 3000, totalCents: 3500 });
  });

  test("a mesma chave, de novo e ao mesmo tempo, é um pedido só", async () => {
    const request = order();

    const together = await Promise.all(Array.from({ length: 5 }, () => placeOrder(request)));
    const later = await placeOrder(request);

    expect(together.filter(({ result }) => result === "created")).toHaveLength(1);
    expect(later.result).toBe("existing");
    expect(new Set([...together, later].map(tokenOf)).size).toBe(1);
    expect(stored(request.key)).toBe(1);
  });

  test("nulo e meio emoji gravam limpos, e a página lê sem dado de quem pediu", async () => {
    const request = order({}, `sem\u0000cebola ${"😀".slice(0, 1)}`);
    request.details.name = "Pessoa\u0000de prova";

    const token = tokenOf(await placeOrder(request));
    const read = await readOrder(token);

    expect(read).toMatchObject({
      status: "pending",
      fulfillment: "delivery",
      neighborhood: "Bairro de prova",
      deliveryFeeCents: 500,
      totalCents: 3500,
      paymentMethod: "cash",
      paymentStatus: "pending",
      items: [{ name: "Prato de prova", quantity: 2, unitPriceCents: 1500, note: "sem cebola \ufffd" }],
    });
    const sent = JSON.stringify(read);
    expect(sent).not.toContain("Pessoa");
    expect(sent).not.toContain(request.details.phone);
    expect(sent).not.toContain("Rua de Prova");
  });

  test("item que não existe é recusado, e nada é gravado", async () => {
    const productId = randomUUID();
    const request = order({ items: [{ productId, quantity: 1, note: "", options: [] }] });

    expect(await placeOrder(request)).toEqual({
      result: "refused",
      reason: "items",
      productIds: [productId],
    });
    expect(stored(request.key)).toBe(0);
  });

  test("código que não existe não é pedido", async () => {
    expect(await readOrder(randomUUID())).toBeNull();
  });
});
