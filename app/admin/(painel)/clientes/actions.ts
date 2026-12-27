"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ERASE_NO_ANSWER, openOrdersText } from "@/lib/panel/customer-text";
import { savePanel } from "@/services/panel-save";
import type { SaveResult } from "@/types/panel";

const GONE =
  "Este cliente não está mais no cadastro. Se você acabou de apagar, deu certo.";

const answerSchema = z.discriminatedUnion("result", [
  z.object({ result: z.literal("ok") }),
  z.object({ result: z.literal("not_found") }),
  z.object({
    result: z.literal("open_orders"),
    numbers: z.array(z.number()).min(1),
  }),
]);

/** Apaga os dados pessoais e deixa os pedidos sem dono. Quem recusa é o banco. */
export async function eraseCustomer(id: string): Promise<SaveResult> {
  return savePanel(z.uuid(), id, async (known, supabase) => {
    const { data, error } = await supabase.rpc("erase_customer", {
      customer_id: known,
    });
    if (error) {
      if (error.code) throw error;
      // Sem código, a resposta do banco se perdeu: pode ter apagado.
      console.error("O banco não respondeu ao apagar o cliente.");
      return { ok: false, error: ERASE_NO_ANSWER };
    }

    const answer = answerSchema.parse(data);
    if (answer.result === "not_found") return { ok: false, error: GONE };
    if (answer.result === "open_orders") {
      return { ok: false, error: openOrdersText(answer.numbers) };
    }
    // As telas guardadas no navegador ainda têm o nome.
    refresh();
    return { ok: true, data: null };
  });
}
