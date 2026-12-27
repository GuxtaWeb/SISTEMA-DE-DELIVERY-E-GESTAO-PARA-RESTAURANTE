import { z } from "zod";
import { isLocalDateTime } from "@/lib/calculations/local-time";
import { EXPENSE_CATEGORY } from "@/lib/panel/finance-text";
import { cleanLine } from "@/lib/utils/clean-line";
import type { ExpenseCategory, ExpenseForm } from "@/types/finance";
import { INVISIBLE } from "./settings";

/* Os mesmos tetos da tabela `expenses`. */
export const EXPENSE_NAME_MAX = 80;
export const EXPENSE_DESCRIPTION_MAX = 500;
/** Sete dígitos de reais: o que o campo de dinheiro aceita. */
const MAX_CENTS = 999_999_999;

const NOT_MONEY = "Escreva um valor, como 5,00.";
export const FUTURE_DATE =
  "Esta data ainda não chegou. Use a de hoje ou uma anterior.";

export const expenseCategories = Object.keys(
  EXPENSE_CATEGORY,
) as ExpenseCategory[];

/** Só com letras que não se veem é vazio. */
const isBlank = (text: string) => text.replace(INVISIBLE, "").trim() === "";

/** Mantém as linhas; os outros caracteres de controle o banco recusaria. */
const cleanLines = (typed: string) =>
  typed
    .replace(/\r\n?/g, "\n")
    .replace(/[^\P{Cc}\n]+/gu, " ")
    .toWellFormed()
    .trim();

type ExpenseValues = {
  name: string;
  category: ExpenseCategory;
  amountCents: number;
  spentOn: string;
  description: string | null;
};

/** A data futura quem recusa é a ação: só ela sabe que dia é hoje. */
export const expenseSchema: z.ZodType<ExpenseValues, ExpenseForm> = z.object({
  name: z
    .string()
    .transform(cleanLine)
    .pipe(
      z
        .string()
        .max(EXPENSE_NAME_MAX, `Use até ${EXPENSE_NAME_MAX} letras.`)
        .refine((name) => !isBlank(name), "Dê um nome à despesa."),
    ),
  category: z.enum(expenseCategories, "Escolha a categoria."),
  amountCents: z
    .number({
      // O NaN é o texto que o campo de dinheiro não entendeu.
      error: ({ input }) =>
        input === null ? "Diga o valor da despesa." : NOT_MONEY,
    })
    .int(NOT_MONEY)
    .positive("O valor precisa ser maior que zero.")
    .max(MAX_CENTS, "Use até R$ 9.999.999,99."),
  spentOn: z
    .string()
    .min(1, "Escolha a data.")
    .refine(
      (day) => day === "" || isLocalDateTime(`${day}T00:00`),
      "Confira a data: ela precisa existir e ser do ano 2000 em diante.",
    ),
  description: z
    .string()
    .transform(cleanLines)
    .pipe(
      z
        .string()
        .max(
          EXPENSE_DESCRIPTION_MAX,
          `Use até ${EXPENSE_DESCRIPTION_MAX} letras.`,
        ),
    )
    .transform((text) => (isBlank(text) ? null : text)),
});
