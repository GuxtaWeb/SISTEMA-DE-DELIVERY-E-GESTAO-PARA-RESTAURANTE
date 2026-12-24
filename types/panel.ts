/**
 * O que toda ação que salva no painel devolve. O erro é um texto pronto para a
 * tela; `field` diz em que campo do formulário ele aparece. Sem `field`, vale
 * para o cadastro inteiro: a entrada venceu, a internet caiu.
 */
export type SaveResult<Field extends string = never, Data = null> =
  | { ok: true; data: Data }
  | { ok: false; error: string; field?: Field };

/** As pastas de foto do bucket `cardapio`. */
export type PhotoFolder = "produtos" | "opcoes" | "banner" | "marca";

/** A foto como o cadastro a guarda: caminho no bucket e medidas. */
export type PhotoRef = { path: string; width: number; height: number };
