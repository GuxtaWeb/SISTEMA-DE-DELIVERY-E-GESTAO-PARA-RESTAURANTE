import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { OrdersSkeleton } from "@/components/admin/orders";
import { OrdersPanel } from "@/components/admin/orders/orders-panel";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { panelQuerySchema } from "@/lib/validations/orders";
import { requireAdmin } from "@/services/auth";
import { readPanelOrders } from "@/services/panel-orders";

export const metadata: Metadata = { title: "Pedidos" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

type SearchParams = PageProps<"/admin/pedidos">["searchParams"];

export default async function OrdersPage({
  searchParams,
}: PageProps<"/admin/pedidos">) {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Pedidos" showsAlerts={false}>
      <Suspense fallback={<OrdersSkeleton />}>
        <OrdersPanel initial={firstRead(searchParams)} />
      </Suspense>
    </AdminPage>
  );
}

/** Sem esperar: quem já tem a lista a mostra antes de esta leitura chegar. */
async function firstRead(searchParams: SearchParams) {
  try {
    const { pedido } = panelQuerySchema.parse(await searchParams);
    return await readPanelOrders({ keep: pedido });
  } catch (error) {
    // A tela abre assim mesmo, avisa e continua tentando.
    unstable_rethrow(error);
    const { code } = error as { code?: string };
    console.error("Não foi possível ler os pedidos.", { code });
    return null;
  }
}
