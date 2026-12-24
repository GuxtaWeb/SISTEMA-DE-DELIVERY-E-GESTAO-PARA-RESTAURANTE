import { expect, test } from "vitest";
import type { PaymentForm } from "@/types/settings";
import { paymentSchema } from "./payment";

const KEY = "123e4567-e12b-12d1-a456-426655440000";

const form: PaymentForm = {
  pix: true,
  cash: false,
  card: true,
  pixKeyType: "random",
  pixKey: KEY.toUpperCase(),
  pixName: "  Fulano   de Tal ",
  pixCity: "Brasília",
};

const off = { ...form, pix: false, pixKeyType: "", pixKey: "", pixName: "", pixCity: "" } as const;

const refusal = (changes: Partial<PaymentForm>) => {
  const result = paymentSchema.safeParse({ ...form, ...changes });
  if (result.success) return null;
  const [{ path, message }] = result.error.issues;
  return [path[0], message];
};

test("grava a chave canônica e o texto como digitado, numa linha", () => {
  expect(paymentSchema.parse(form)).toEqual({
    payments: ["pix", "card"],
    pix_key_type: "random",
    pix_key: KEY,
    pix_name: "Fulano de Tal",
    pix_city: "Brasília",
  });
});

test("Pix desligado e sem chave limpa chave e tipo juntos", () => {
  expect(paymentSchema.parse({ ...off, cash: true, pixKeyType: "cpf" })).toEqual({
    payments: ["cash", "card"],
    pix_key_type: null,
    pix_key: null,
    pix_name: null,
    pix_city: null,
  });
});

test.each([
  [{ pix: false, card: false }, "card", "Deixe ao menos uma forma de pagamento ligada."],
  [{ pixKeyType: "" as const }, "pixKeyType", "Escolha o tipo da chave."],
  [{ pixKey: " " }, "pixKey", "Escreva a chave Pix."],
  [{ pixKeyType: "email" as const }, "pixKey", "A chave não confere com o tipo escolhido."],
  [{ pix: false, pixKeyType: "cpf" as const }, "pixKey", "A chave não confere com o tipo escolhido."],
  [{ pix: false, pixKeyType: "" as const }, "pixKeyType", "Escolha o tipo da chave."],
  [{ pixName: "" }, "pixName", "Escreva o nome de quem recebe."],
  [{ pixName: "🍲" }, "pixName", "O nome precisa ter letras ou números."],
  [{ pixName: "a".repeat(26) }, "pixName", "Use até 25 letras no nome. Abrevie, se precisar."],
  [{ pix: false, pixName: "a".repeat(26) }, "pixName", "Use até 25 letras no nome. Abrevie, se precisar."],
  [{ pixCity: " " }, "pixCity", "Escreva a cidade."],
  [{ pixCity: "🍲" }, "pixCity", "A cidade precisa ter letras ou números."],
  [{ pixCity: "a".repeat(16) }, "pixCity", "Use até 15 letras na cidade. Abrevie, se precisar."],
])("recusa %o", (changes, field, message) => {
  expect(refusal(changes)).toEqual([field, message]);
});

test("o tamanho é contado depois da limpeza", () => {
  // Acentos e emoji somem no código Pix.
  expect(refusal({ pixName: `${"ã".repeat(25)} 🍲` })).toBeNull();
});
