import { expect, test } from "vitest";
import { formatPhone, whatsappUrl } from "./phone";

test.each([
  ["11912345678", "(11) 91234-5678"],
  ["1133334444", "(11) 3333-4444"],
  ["5511912345678", "(11) 91234-5678"],
  // O que já veio escrito, e o que não é telefone de DDD, fica como está.
  ["(11) 91234-5678", "(11) 91234-5678"],
  ["11 3333-4444 (recado)", "11 3333-4444 (recado)"],
  ["08001234567", "08001234567"],
  ["33334444", "33334444"],
  ["telefone de exemplo", "telefone de exemplo"],
])("mostra %s como %s", (stored, shown) => {
  expect(formatPhone(stored)).toBe(shown);
});

test.each([
  "11912345678",
  "(11) 91234-5678",
  "+55 11 91234-5678",
  "5511912345678",
])("abre a conversa de %s", (stored) => {
  expect(whatsappUrl(stored)).toBe("https://wa.me/5511912345678");
});

test("DDD 55 não é confundido com o código do país", () => {
  expect(whatsappUrl("55912345678")).toBe("https://wa.me/5555912345678");
});

test.each([null, "", "33334444", "08001234567", "sem número"])(
  "%s não vira botão",
  (stored) => {
    expect(whatsappUrl(stored)).toBeNull();
  },
);
