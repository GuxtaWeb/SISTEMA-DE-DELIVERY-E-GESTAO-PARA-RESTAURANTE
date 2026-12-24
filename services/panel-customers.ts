import "server-only";
import { z } from "zod";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { CUSTOMERS_PER_PAGE } from "@/lib/validations/customers";
import { Constants } from "@/types/database";
import type { CustomerDetail, CustomerList } from "@/types/customer";
import { getRestaurant } from "./restaurant";

const { order_fulfillment, order_status, payment_method, payment_status } =
  Constants.public.Enums;

const summary = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
  orders: z.number(),
  spent_cents: z.number(),
  last_order_at: z.string().nullable(),
});

function toSummary({ spent_cents, last_order_at, ...rest }: z.infer<typeof summary>) {
  return { ...rest, spentCents: spent_cents, lastOrderAt: last_order_at };
}

const listSchema = z.object({
  total: z.number(),
  customers: z.array(summary.transform(toSummary)),
});

const optional = z
  .string()
  .nullable()
  .transform((text) => text ?? "");

const detailSchema = summary
  .extend({
    created_at: z.string(),
    addresses: z.array(
      z.object({
        id: z.string(),
        cep: z.string(),
        street: z.string(),
        number: z.string(),
        neighborhood: z.string(),
        complement: optional,
        reference: optional,
      }),
    ),
    orders_total: z.number(),
    order_list: z.array(
      z
        .object({
          id: z.string(),
          number: z.number(),
          status: z.enum(order_status),
          fulfillment: z.enum(order_fulfillment),
          total_cents: z.number(),
          payment_method: z.enum(payment_method),
          payment_status: z.enum(payment_status),
          created_at: z.string(),
        })
        .transform((order) => ({
          id: order.id,
          number: order.number,
          status: order.status,
          fulfillment: order.fulfillment,
          totalCents: order.total_cents,
          paymentMethod: order.payment_method,
          paymentStatus: order.payment_status,
          createdAt: order.created_at,
        })),
    ),
  })
  .transform(
    ({ created_at, orders_total, order_list, addresses, ...rest }) => ({
      ...toSummary(rest),
      createdAt: created_at,
      addresses,
      ordersTotal: orders_total,
      orderList: order_list,
    }),
  );

/** Lidos com a sessão da pessoa: o banco confere se é administrador. */
async function connect() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  return (await createClient(env)).supabase;
}

/** Só o código: a mensagem do banco pode repetir o que se buscou. */
function failure(code: string) {
  return Object.assign(new Error(`Não deu para ler os clientes (${code}).`), {
    code,
  });
}

async function timeZone() {
  return (await getRestaurant()).operation.timeZone;
}

export async function readCustomers({
  search,
  page,
}: {
  search: string;
  page: number;
}): Promise<CustomerList> {
  const supabase = await connect();
  const { data, error } = await supabase.rpc("search_customers", {
    search,
    page_number: page,
    page_size: CUSTOMERS_PER_PAGE,
  });
  if (error) throw failure(error.code);

  return { ...listSchema.parse(data), timeZone: await timeZone() };
}

export async function readCustomer(
  id: string,
  page: number,
): Promise<{ customer: CustomerDetail; timeZone: string } | null> {
  const supabase = await connect();
  const { data, error } = await supabase.rpc("get_customer", {
    customer_id: id,
    page_number: page,
    page_size: CUSTOMERS_PER_PAGE,
  });
  if (error) throw failure(error.code);
  if (data === null) return null;

  return { customer: detailSchema.parse(data), timeZone: await timeZone() };
}
