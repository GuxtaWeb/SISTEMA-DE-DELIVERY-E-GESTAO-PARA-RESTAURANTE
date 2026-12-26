import type { SaveResult } from "@/types/panel";

/* O que as ações que salvam respondem, dos dois lados. */

export const SESSION_EXPIRED =
  "Sua entrada venceu. Entre de novo em outra aba e tente outra vez aqui: nada do que você digitou se perdeu.";
export const SAVE_FAILED =
  "Não deu para salvar. Confira a internet e tente de novo.";

/*
 * A chamada que lança não diz se o servidor gravou: a internet pode ter caído só
 * na volta. Repetir uma mudança dá no mesmo; repetir um cadastro novo cria outro.
 */
export const NO_ANSWER =
  "A resposta não chegou, e não deu para saber se foi salvo. Confira a internet e tente de novo.";
export const NO_ANSWER_NEW =
  "A resposta não chegou, e o cadastro pode já ter sido criado. Confira na lista antes de tentar de novo.";
export const NO_ANSWER_NEW_GROUP =
  "A resposta não chegou, e o grupo pode já ter sido criado. Antes de tentar de novo, abra um produto em outra aba e confira em “Usar um grupo que já existe”.";

/** O aviso de uma lista: sem resposta, não dá para afirmar que não mudou. */
export function failedChange(what: string, error: string) {
  return error === NO_ANSWER ? error : `${what} ${error}`;
}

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

/**
 * Chama a ação: se a chamada lançar (rede, versão nova publicada), a tela fica e
 * mostra `noAnswer`. Quem cria passa o aviso que manda conferir antes.
 */
export async function trySave<Field extends string, Data>(
  run: () => Promise<SaveResult<Field, Data>>,
  noAnswer: string = NO_ANSWER,
): Promise<SaveResult<Field, Data>> {
  try {
    return await run();
  } catch {
    return { ok: false, error: noAnswer };
  }
}
