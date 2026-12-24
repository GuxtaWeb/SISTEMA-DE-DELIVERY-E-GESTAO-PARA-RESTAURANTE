import { unstable_rethrow } from "next/navigation";
import type { SaveResult } from "@/types/panel";

/**
 * A ação que rejeita (a internet caiu) vira erro na tela. Ponto único: o
 * `trySave` de `lib/panel/save.ts` entra no lugar deste.
 */
export async function attempt<Field extends string, Data>(
  run: () => Promise<SaveResult<Field, Data>>,
): Promise<SaveResult<Field, Data>> {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    return {
      ok: false,
      error: "Não deu para salvar. Confira a internet e tente de novo.",
    };
  }
}
