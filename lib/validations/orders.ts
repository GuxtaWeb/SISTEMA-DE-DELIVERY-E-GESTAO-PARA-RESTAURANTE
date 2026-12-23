import { z } from "zod";
import { Constants } from "@/types/database";

/** O que vem do endereço: valor estranho é o mesmo que nenhum. */
export const panelQuerySchema = z.object({
  dia: z.iso
    .date()
    .refine((day) => day >= "2000-01-01")
    .optional()
    .catch(undefined),
  pedido: z.coerce
    .number()
    .int()
    .positive()
    // O `number` do pedido é um inteiro do Postgres.
    .max(2_147_483_647)
    .optional()
    .catch(undefined),
});

const { order_status, payment_status } = Constants.public.Enums;

export const statusChangeSchema = z
  .object({
    id: z.uuid(),
    from: z.enum(order_status),
    to: z.enum(order_status),
  })
  .refine(({ from, to }) => from !== to);

export const paymentChangeSchema = z.object({
  id: z.uuid(),
  to: z.enum(payment_status),
});
