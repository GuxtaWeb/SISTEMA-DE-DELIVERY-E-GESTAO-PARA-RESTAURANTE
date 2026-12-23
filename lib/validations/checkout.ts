import { z } from "zod";
import { quoteDelivery } from "@/lib/calculations/delivery";
import { formatBRL, parseBRL } from "@/lib/calculations/money";
import {
  canScheduleAt,
  getStoreStatus,
  hasSlots,
} from "@/lib/calculations/store-hours";
import { describeRefusal } from "@/lib/restaurant/quote-text";
import type { CheckoutDetails, CheckoutForm } from "@/types/checkout";
import type { Cents } from "@/types/order";
import type {
  Fulfillment,
  Operation,
  PaymentMethod,
} from "@/types/restaurant";

export type CheckoutRules = Fulfillment & {
  operation: Operation;
  payments: PaymentMethod[];
  /** Total dos produtos, já com desconto: o troco depende dele. */
  productsCents: Cents;
};

export const emptyCheckout: CheckoutForm = {
  name: "",
  phone: "",
  receiving: "delivery",
  cep: "",
  street: "",
  number: "",
  neighborhood: "",
  complement: "",
  reference: "",
  payment: "",
  changeFor: "",
  when: "now",
  scheduledFor: "",
};

export const SLOT_GONE =
  "Esse horário não está mais disponível. Escolha outro.";

/** O campo da tela usa o mesmo limite que o servidor. */
export const maxLengths = {
  name: 80,
  street: 120,
  number: 10,
  neighborhood: 80,
  complement: 80,
  reference: 120,
} as const;

/** DDD não tem zero; celular tem nove dígitos e começa com 9. */
export const PHONE = /^[1-9]{2}(?:9\d{8}|[2-5]\d{7})$/;

/** Ninguém entrega uma nota a mais: troco desse tamanho é erro de digitação. */
const LARGEST_NOTE_CENTS: Cents = 20000;

const digits = z.string().transform((typed) => typed.replace(/\D/g, ""));

export const text = (field: keyof typeof maxLengths) =>
  z
    .string()
    .trim()
    .max(maxLengths[field], `Use até ${maxLengths[field]} letras.`);

/**
 * Confere o checkout na tela. O servidor confere só o formato (order.ts), e o
 * banco, as regras de agora. As do restaurante entram por parâmetro porque o
 * dono pode mudá-las.
 */
export function checkoutSchema({
  delivery,
  acceptsPickup,
  payments,
  productsCents,
  operation,
}: CheckoutRules): z.ZodType<CheckoutDetails, CheckoutForm> {
  /**
   * Quem pediu para marcar precisa do horário. Fechada, só dá para marcar.
   * O relógio é lido na hora: a tela pode estar aberta há muito tempo.
   */
  function asksTime({ when }: Pick<CheckoutForm, "when">, now: Date): boolean {
    const { mode, scheduleDays } = operation;
    if (scheduleDays === null || mode === "closed") return false;
    if (when === "later") return true;
    return !getStoreStatus(operation, now).isOpen && hasSlots(operation, now);
  }

  function totalCents(form: Omit<CheckoutForm, "payment">): Cents {
    if (form.receiving === "pickup") return productsCents;
    const quote = quoteDelivery(delivery, form);
    return productsCents + (quote.status === "served" ? quote.feeCents : 0);
  }

  return z
    .object({
      name: text("name").min(1, "Diga seu nome."),
      phone: digits.pipe(
        z.string().regex(PHONE, "Confira o telefone, com DDD."),
      ),
      receiving: z
        .enum(["delivery", "pickup"])
        .refine(
          (way) => way === "delivery" || acceptsPickup,
          "A retirada não está disponível.",
        ),
      cep: digits,
      street: text("street"),
      number: text("number"),
      neighborhood: text("neighborhood"),
      complement: text("complement"),
      reference: text("reference"),
      payment: z
        .enum(["", "pix", "cash", "card"])
        .refine(
          (method) => method !== "" && payments.includes(method),
          "Escolha como vai pagar.",
        ),
      changeFor: z.string(),
      when: z.enum(["now", "later"]),
      scheduledFor: z.string(),
    })
    .superRefine((form, context) => {
      const fail = (field: keyof CheckoutForm, message: string) =>
        context.addIssue({ code: "custom", path: [field], message });

      if (form.receiving === "delivery") {
        if (!form.street) fail("street", "Diga a rua.");
        if (!form.number) fail("number", 'Diga o número, ou "S/N".');
        if (!form.neighborhood) fail("neighborhood", "Diga o bairro.");

        const { status } = quoteDelivery(delivery, form);
        if (status !== "served") {
          const refusal = describeRefusal(status, {
            acceptsPickup,
            hasNeighborhood: true,
          });
          // CEP da cidade sem região: quem não foi achado é o bairro.
          if (status !== "not_served") fail("cep", refusal);
          else if (form.neighborhood) fail("neighborhood", refusal);
        }
      }

      const now = new Date();
      if (asksTime(form, now)) {
        if (form.scheduledFor === "") {
          fail("scheduledFor", "Escolha um horário.");
        } else if (!canScheduleAt(operation, new Date(form.scheduledFor), now)) {
          fail("scheduledFor", SLOT_GONE);
        }
      }

      if (form.payment === "cash" && form.changeFor.trim() !== "") {
        const paidCents = parseBRL(form.changeFor);
        const total = totalCents(form);
        if (paidCents === null) {
          fail("changeFor", "Escreva só o valor, como 100.");
        } else if (paidCents < total) {
          fail(
            "changeFor",
            `O total é ${formatBRL(total)}. O valor precisa ser maior.`,
          );
        } else if (paidCents - total >= LARGEST_NOTE_CENTS) {
          fail(
            "changeFor",
            `O troco daria ${formatBRL(paidCents - total)}. Confira o valor.`,
          );
        }
      }
    })
    .transform((form) => {
      const {
        name,
        phone,
        receiving,
        payment,
        changeFor,
        when,
        scheduledFor,
        ...address
      } = form;
      const paidCents = payment === "cash" ? parseBRL(changeFor) : null;

      return {
        name,
        phone,
        address: receiving === "delivery" ? address : null,
        // Vazio não chega aqui: o campo acima recusa.
        payment: payment as PaymentMethod,
        // O valor certinho não precisa de troco.
        changeForCents:
          paidCents !== null && paidCents > totalCents(form) ? paidCents : null,
        scheduledFor:
          (asksTime({ when }, new Date()) && scheduledFor) || null,
      };
    });
}
