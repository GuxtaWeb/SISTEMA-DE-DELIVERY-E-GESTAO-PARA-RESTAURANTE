import { z } from "zod";
import { PIX_CITY_MAX, PIX_NAME_MAX, pixText } from "@/lib/pix/code";
import { pixKeyOf } from "@/lib/pix/key";
import { Constants, type TablesUpdate } from "@/types/database";
import type { PaymentForm } from "@/types/settings";
import { oneLine } from "./settings";

/** As colunas de `restaurant_settings` que a tela de Pagamento grava. */
export type PaymentValues = Pick<
  TablesUpdate<"restaurant_settings">,
  "payments" | "pix_key_type" | "pix_key" | "pix_name" | "pix_city"
>;

const NAME = {
  field: "pixName",
  max: PIX_NAME_MAX,
  missing: "Escreva o nome de quem recebe.",
  unreadable: "O nome precisa ter letras ou números.",
  long: `Use até ${PIX_NAME_MAX} letras no nome. Abrevie, se precisar.`,
} as const;

const CITY = {
  field: "pixCity",
  max: PIX_CITY_MAX,
  missing: "Escreva a cidade.",
  unreadable: "A cidade precisa ter letras ou números.",
  long: `Use até ${PIX_CITY_MAX} letras na cidade. Abrevie, se precisar.`,
} as const;

/** Entra o que foi digitado, sai o que vai para o banco. A chave nunca vai na mensagem. */
export const paymentSchema: z.ZodType<PaymentValues, PaymentForm> = z
  .object({
    pix: z.boolean(),
    cash: z.boolean(),
    card: z.boolean(),
    pixKeyType: z.enum([...Constants.public.Enums.pix_key_type, ""]),
    pixKey: z.string().trim(),
    pixName: oneLine,
    pixCity: oneLine,
  })
  .transform((form, context) => {
    const { pix, pixKeyType: type, pixKey, pixName, pixCity } = form;
    const refuse = (field: keyof PaymentForm, message: string) =>
      context.addIssue({ code: "custom", path: [field], message });

    const payments = Constants.public.Enums.payment_method.filter(
      (method) => form[method],
    );
    if (payments.length === 0) {
      refuse("card", "Deixe ao menos uma forma de pagamento ligada.");
    }

    let key: string | null = null;
    if (pix || pixKey) {
      if (type === "") refuse("pixKeyType", "Escolha o tipo da chave.");
      if (!pixKey) refuse("pixKey", "Escreva a chave Pix.");
      else if (type !== "") {
        key = pixKeyOf(type, pixKey);
        if (!key) refuse("pixKey", "A chave não confere com o tipo escolhido.");
      }
    }

    // O tamanho é o do código Pix: passando, o banco do pagador mostra cortado.
    for (const [text, rule] of [[pixName, NAME], [pixCity, CITY]] as const) {
      const clean = pixText(text);
      if (!text) {
        if (pix) refuse(rule.field, rule.missing);
      } else if (!clean) refuse(rule.field, rule.unreadable);
      else if (clean.length > rule.max) refuse(rule.field, rule.long);
    }

    return {
      payments,
      // Sem chave, o tipo sai junto.
      pix_key_type: key && type ? type : null,
      pix_key: key,
      pix_name: pixName || null,
      pix_city: pixCity || null,
    };
  });
