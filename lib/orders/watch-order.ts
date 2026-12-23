import { listen } from "@/lib/supabase/browser";
import type { PublicOrder } from "@/types/order";

/** Sem sinal, é a consulta que atualiza. Contada da última resposta. */
const POLL_MS = 30_000;
const TIMEOUT_MS = 10_000;

/** Mantém o pedido em dia, pelo sinal e pela consulta. Devolve a função que para. */
export function watchOrder({
  token,
  onOrder,
  onUpdating,
}: {
  token: string;
  onOrder: (order: PublicOrder) => void;
  onUpdating: (isUpdating: boolean) => void;
}): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: AbortController | undefined;
  let isDue = false;
  let isStopped = false;

  async function update() {
    // Aba oculta não busca, e uma busca em andamento atende depois o que chegar.
    if (document.hidden || current) {
      isDue = true;
      return;
    }
    isDue = false;
    clearTimeout(timer);
    const request = (current = new AbortController());
    const timeout = setTimeout(() => request.abort(), TIMEOUT_MS);
    onUpdating(true);
    try {
      const response = await fetch(`/pedido/${token}/agora`, {
        cache: "no-store",
        signal: request.signal,
      });
      if (response.ok) {
        const order: PublicOrder = await response.json();
        if (!isStopped) onOrder(order);
      }
    } catch {
      // Sem resposta, fica o que há.
    }
    clearTimeout(timeout);
    current = undefined;
    if (isStopped) return;
    onUpdating(false);
    timer = setTimeout(update, POLL_MS);
    if (isDue) void update();
  }

  function wake() {
    if (!document.hidden && isDue) void update();
  }

  document.addEventListener("visibilitychange", wake);
  timer = setTimeout(update, POLL_MS);
  const stopListening = listen({
    topic: `pedido:${token}`,
    onChange: () => void update(),
    // Caiu a escuta, a consulta segue: não há o que mostrar.
    onConnection: () => {},
  });

  return () => {
    isStopped = true;
    stopListening();
    clearTimeout(timer);
    current?.abort();
    onUpdating(false);
    document.removeEventListener("visibilitychange", wake);
  };
}
