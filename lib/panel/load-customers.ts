import { SessionLostError } from "@/lib/orders/feed";
import type { CustomerList } from "@/types/customer";

export type CustomerQuery = { search: string; page: number };

/** POST: o que se busca é dado pessoal e não vai ao endereço. */
export async function loadCustomers(
  { search, page }: CustomerQuery,
  signal: AbortSignal,
): Promise<CustomerList> {
  const response = await fetch("/admin/clientes/lista", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ busca: search, pagina: page }),
    cache: "no-store",
    // Sem seguir: o desvio para a entrada é a resposta.
    redirect: "manual",
    signal,
  });
  if (response.type === "opaqueredirect") throw new SessionLostError();
  if (!response.ok) throw new Error(`Busca com status ${response.status}.`);
  return response.json();
}
