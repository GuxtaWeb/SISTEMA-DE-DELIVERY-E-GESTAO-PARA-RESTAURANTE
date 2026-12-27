"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { localDay } from "@/lib/orders/day";
import { NO_ANSWER } from "@/lib/panel/save";
import { expenseSchema, FUTURE_DATE } from "@/lib/validations/expense";
import { INVALID_INPUT, savePanel } from "@/services/panel-save";
import { getRestaurant } from "@/services/restaurant";
import type { ExpenseForm } from "@/types/finance";
import type { SaveResult } from "@/types/panel";

const GONE = "Esta despesa não existe mais. Volte à lista para conferir.";

const idSchema = z.uuid();

type Result = SaveResult<keyof ExpenseForm>;
/** O que o banco respondeu: as linhas mudadas ou o erro. */
type Answer = { data: { id: string }[] | null; error: { code?: string } | null };

/**
 * A conta sem permissão não recebe erro, e sim zero linhas: sem linha mudada,
 * nada foi salvo.
 */
function settle({ data, error }: Answer): SaveResult {
  if (error) {
    if (error.code) throw error;
    // Sem código, a resposta do banco se perdeu: pode ter gravado.
    console.error("O banco não respondeu ao salvar a despesa.");
    return { ok: false, error: NO_ANSWER };
  }
  if (!data?.length) return { ok: false, error: GONE };
  // Não há cache no servidor: é a tela guardada no navegador que ficou velha.
  refresh();
  return { ok: true, data: null };
}

function save(
  id: string,
  input: ExpenseForm,
  write: (
    supabase: Parameters<Parameters<typeof savePanel>[2]>[1],
    row: {
      name: string;
      category: NonNullable<ExpenseForm["category"]>;
      amount_cents: number;
      spent_on: string;
      description: string | null;
    },
  ) => PromiseLike<Answer>,
): Promise<Result> {
  return savePanel(expenseSchema, input, async (expense, supabase) => {
    // Fora do schema: o id não é campo do formulário.
    if (!idSchema.safeParse(id).success) {
      return { ok: false, error: INVALID_INPUT };
    }
    // O banco aceita data futura; o dia é o do restaurante, e não o do servidor.
    const { operation } = await getRestaurant();
    if (expense.spentOn > localDay(new Date(), operation.timeZone)) {
      return { ok: false, error: FUTURE_DATE, field: "spentOn" };
    }
    return settle(
      await write(supabase, {
        name: expense.name,
        category: expense.category,
        amount_cents: expense.amountCents,
        spent_on: expense.spentOn,
        description: expense.description,
      }),
    );
  });
}

/**
 * O `id` nasce no formulário. Enviado de novo, porque a resposta se perdeu, ele
 * acha a despesa já criada e a deixa como foi enviada agora, sem criar outra.
 */
export async function createExpense(
  id: string,
  input: ExpenseForm,
): Promise<Result> {
  return save(id, input, (supabase, row) =>
    supabase.from("expenses").upsert({ id, ...row }).select("id"),
  );
}

export async function updateExpense(
  id: string,
  input: ExpenseForm,
): Promise<Result> {
  return save(id, input, (supabase, row) =>
    supabase.from("expenses").update(row).eq("id", id).select("id"),
  );
}

export async function deleteExpense(id: string): Promise<SaveResult> {
  return savePanel(idSchema, id, async (known, supabase) =>
    settle(
      await supabase.from("expenses").delete().eq("id", known).select("id"),
    ),
  );
}
