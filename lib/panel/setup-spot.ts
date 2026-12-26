/* O caminho até a lista do que falta. */

const PARAM = "falta";
const HOME = "/admin/dashboard";

/** O endereço que chega com a lista à vista, também em outra aba. */
export const setupHref = `${HOME}?${PARAM}=1`;

export const asksForSetup = (params: { has(name: string): boolean }) =>
  params.has(PARAM);

/** O mesmo endereço sem o pedido. Nulo: não há pedido, ou a tela já é outra. */
export function withoutSetup(href: string): string | null {
  const { pathname, searchParams, hash } = new URL(href);
  if (pathname !== HOME || !asksForSetup(searchParams)) return null;

  searchParams.delete(PARAM);
  const query = searchParams.toString();
  return pathname + (query && `?${query}`) + hash;
}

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
