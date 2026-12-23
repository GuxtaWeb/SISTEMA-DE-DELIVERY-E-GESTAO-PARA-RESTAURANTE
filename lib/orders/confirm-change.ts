/* Uma mudança cuja resposta pode não chegar: nunca dizer que não salvou sem saber. */

const DEADLINE_MS = 15_000;

export class UnconfirmedError extends Error {}

export async function confirmChange<Status>({
  to,
  send,
  reread,
  isFinal,
}: {
  to: Status;
  send: () => Promise<{ result: "ok" | "stale" | "not_allowed"; status: Status }>;
  /** O status do pedido numa leitura nova; null se ela falhou ou não o trouxe. */
  reread: () => Promise<Status | null>;
  /** Erros que não se resolvem relendo. */
  isFinal: (error: unknown) => boolean;
}) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new UnconfirmedError();
  try {
    return await Promise.race([
      send(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(reject, DEADLINE_MS, timeout);
      }),
    ]);
  } catch (error) {
    if (isFinal(error)) throw error;
    const status = await reread();
    if (status === to) return { result: "ok" as const, status: to };
    // Depois do prazo, o pedido ainda pode mudar.
    if (status === null || error === timeout) throw new UnconfirmedError();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
