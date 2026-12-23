// Só o servidor importa. Confere o formato; região, horário e pagamento aceito são do banco,
// que lê o valor de agora. O que não está aqui (preço, total) é descartado.
import { z } from "zod";
import { MAX_NOTE_LENGTH, MAX_QUANTITY } from "@/lib/cart/cart";
import { maxLengths, PHONE, text } from "./checkout";

/** O Postgres recusa o caractere nulo e a metade de um emoji. */
const clean = z
  .string()
  .transform((typed) =>
    typed.replace(/\p{Cc}+/gu, " ").toWellFormed().trim(),
  );

const line = (field: keyof typeof maxLengths) => clean.pipe(text(field));
const required = (field: keyof typeof maxLengths) =>
  line(field).pipe(z.string().min(1));

const cents = z.int().min(0);

const address = z.object({
  cep: z.string().regex(/^\d{8}$/),
  street: required("street"),
  number: required("number"),
  neighborhood: required("neighborhood"),
  complement: line("complement"),
  reference: line("reference"),
});

const item = z.object({
  productId: z.guid(),
  quantity: z.int().min(1).max(MAX_QUANTITY),
  note: clean.pipe(z.string().max(MAX_NOTE_LENGTH)),
  options: z
    .array(z.object({ optionId: z.guid(), quantity: z.int().min(1) }))
    .max(100),
});

export const orderSchema = z.object({
  key: z.guid(),
  seenTotalCents: cents,
  details: z
    .object({
      name: required("name"),
      phone: z.string().regex(PHONE),
      address: address.nullable(),
      payment: z.enum(["pix", "cash", "card"]),
      changeForCents: cents.nullable(),
    })
    .refine(
      ({ payment, changeForCents }) =>
        payment === "cash" || changeForCents === null,
    ),
  items: z.array(item).min(1).max(100),
});
