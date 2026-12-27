import { describe, expect, test } from "vitest";
import { Constants } from "@/types/database";
import type { ExpenseForm } from "@/types/finance";
import { expenseCategories, expenseSchema } from "./expense";

const form: ExpenseForm = {
  name: "Conta de luz",
  category: "energy",
  amountCents: 32050,
  spentOn: "2026-12-24",
  description: "",
};

/** A mensagem de cada campo recusado. */
function refused(changes: Partial<Record<keyof ExpenseForm, unknown>>) {
  const result = expenseSchema.safeParse({ ...form, ...changes });
  return Object.fromEntries(
    (result.error?.issues ?? []).map(({ path, message }) => [
      path.join("."),
      message,
    ]),
  );
}

test("as categorias são as do banco", () => {
  expect([...expenseCategories].sort()).toEqual(
    [...Constants.public.Enums.expense_category].sort(),
  );
});

test("limpa os espaços e guarda a descrição vazia como nula", () => {
  expect(
    expenseSchema.parse({ ...form, name: "  Conta de luz ", description: " \u200b " }),
  ).toEqual({ ...form, description: null });
  expect(
    expenseSchema.parse({ ...form, description: " a\r\nb\u0000c " }).description,
  ).toBe("a\nb c");
});

test("o formulário vazio diz o que falta em cada campo", () => {
  expect(
    refused({ name: "", category: null, amountCents: null, spentOn: "" }),
  ).toEqual({
    name: "Dê um nome à despesa.",
    category: "Escolha a categoria.",
    amountCents: "Diga o valor da despesa.",
    spentOn: "Escolha a data.",
  });
});

describe("recusa", () => {
  test.each([
    ["name", "\u200b", "Dê um nome à despesa."],
    ["name", "a".repeat(81), "Use até 80 letras."],
    ["category", "lucro", "Escolha a categoria."],
    ["amountCents", 0, "O valor precisa ser maior que zero."],
    ["amountCents", -1, "O valor precisa ser maior que zero."],
    ["amountCents", Number.NaN, "Escreva um valor, como 5,00."],
    ["amountCents", 1.5, "Escreva um valor, como 5,00."],
    ["amountCents", 1_000_000_000, "Use até R$ 9.999.999,99."],
    ["description", "a".repeat(501), "Use até 500 letras."],
  ])("%s %j", (field, value, message) => {
    expect(refused({ [field]: value })).toEqual({ [field]: message });
  });

  test.each(["2026-02-30", "1999-12-31", "24/12/2026", "2026-12-24T10:00"])(
    "a data %s",
    (spentOn) => {
      expect(refused({ spentOn }).spentOn).toMatch(/^Confira a data/);
    },
  );
});

test("aceita os limites", () => {
  expect(
    refused({
      name: "a".repeat(80),
      amountCents: 999_999_999,
      spentOn: "2000-01-01",
      description: "a".repeat(500),
    }),
  ).toEqual({});
  expect(refused({ amountCents: 1 })).toEqual({});
});
