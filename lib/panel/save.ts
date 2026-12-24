import type { SaveResult } from "@/types/panel";

/* O que as ações que salvam respondem, dos dois lados. */

export const SESSION_EXPIRED =
  "Sua entrada venceu. Entre de novo em outra aba e tente outra vez aqui: nada do que você digitou se perdeu.";
export const SAVE_FAILED =
  "Não deu para salvar. Confira a internet e tente de novo.";

const REFUSED_VALUE = "Não deu para salvar. Confira o que foi digitado.";

/** A gravação de configuração que o banco não fez. */
export function refusedSave(reason: "not_admin" | "overlap" | "invalid" | "failed") {
  const error =
    reason === "not_admin"
      ? SESSION_EXPIRED
      : reason === "failed"
        ? SAVE_FAILED
        : REFUSED_VALUE;
  return { ok: false as const, error };
}

/** Chama a ação: se a chamada lançar (rede, versão nova publicada), a tela fica. */
export async function trySave<Field extends string, Data>(
  run: () => Promise<SaveResult<Field, Data>>,
): Promise<SaveResult<Field, Data>> {
  try {
    return await run();
  } catch {
    return { ok: false, error: SAVE_FAILED };
  }
}
