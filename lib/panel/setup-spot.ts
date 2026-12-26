/* O caminho até a lista do que falta. */

const PARAM = "falta";

/** O endereço que chega com a lista à vista, também em outra aba. */
export const setupHref = `/admin/dashboard?${PARAM}=1`;

export const asksForSetup = (params: { has(name: string): boolean }) =>
  params.has(PARAM);

/** Quem mostra a lista da tela à vista; a de tela escondida sai daqui. */
let current: (() => void) | null = null;

/** A lista apareceu. Devolve o que chamar quando ela sair de vista. */
export function enterSetup(show: () => void) {
  current = show;
  return () => {
    if (current === show) current = null;
  };
}

/** Leva à lista, se ela já está na tela. Falso: é preciso ir até lá. */
export function showSetup(): boolean {
  current?.();
  return current !== null;
}
