import type { SceneId } from "@/lib/scenes/scenes";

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

/** A categoria como o painel a mostra, escondida ou não. */
export type PanelCategory = {
  id: string;
  slug: string;
  name: string;
  description: string;
  sceneId: SceneId;
  isActive: boolean;
  productCount: number;
  /** Slides do banner que só levam a ela: sem ela, somem da loja. */
  slideCount: number;
};
