import type { PanelOrders } from "@/types/order";
import { SessionLostError } from "./feed";

/** A releitura pela rota do painel. `search` é o endereço da tela. */
export async function loadOrders(
  day: string | null,
  search: string,
  signal: AbortSignal,
): Promise<PanelOrders> {
  const query = new URLSearchParams();
  const number = new URLSearchParams(search).get("pedido");
  if (day) query.set("dia", day);
  if (number) query.set("pedido", number);

  const response = await fetch(`/admin/pedidos/lista?${query}`, {
    cache: "no-store",
    // Sem seguir: o desvio para a entrada é a resposta.
    redirect: "manual",
    signal,
  });
  if (response.type === "opaqueredirect") throw new SessionLostError();
  if (!response.ok) throw new Error(`Releitura com status ${response.status}.`);
  return response.json();
}
