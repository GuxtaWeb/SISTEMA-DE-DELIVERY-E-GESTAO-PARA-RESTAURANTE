/**
 * Os envios de um mesmo formulário: enquanto há um, sair pergunta antes, e
 * descartar cancela todos. Sem isso, a foto chegava depois e sujava o que
 * acabou de ser descartado.
 */
export function createUploadGroup(onBusy: (isBusy: boolean) => void) {
  const members = new Set<() => void>();
  const busy = new Set<() => void>();

  return {
    /** Não há saída: a tela escondida desliga os efeitos, e o envio segue. */
    join(cancel: () => void) {
      members.add(cancel);
      return {
        setBusy(isBusy: boolean) {
          if (isBusy) busy.add(cancel);
          else busy.delete(cancel);
          onBusy(busy.size > 0);
        },
      };
    },
    cancelAll() {
      members.forEach((cancel) => cancel());
    },
  };
}
