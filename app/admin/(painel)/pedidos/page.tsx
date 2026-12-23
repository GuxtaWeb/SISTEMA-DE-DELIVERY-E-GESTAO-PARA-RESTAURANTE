import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { OrdersSkeleton, SoundButton } from "@/components/admin/orders";
import { OrdersPanel } from "@/components/admin/orders/orders-panel";
import { AdminShell } from "@/components/admin/shell/admin-shell";
import { panelQuerySchema } from "@/lib/validations/orders";
import { requireAdmin } from "@/services/auth";
import { readPanelOrders } from "@/services/panel-orders";
import { logout } from "../actions";

export const metadata: Metadata = { title: "Pedidos" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

type SearchParams = PageProps<"/admin/pedidos">["searchParams"];

export default async function OrdersPage({
  searchParams,
}: PageProps<"/admin/pedidos">) {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  const { email } = await requireAdmin();

  return (
    <Suspense
      fallback={
        <AdminShell
          email={email}
          logout={logout}
          current="/admin/pedidos"
          pendingCount={0}
          title="Pedidos"
          tools={<SoundButton />}
        >
          <OrdersSkeleton />
        </AdminShell>
      }
    >
      <FirstRead email={email} searchParams={searchParams} />
    </Suspense>
  );
}

async function FirstRead({
  email,
  searchParams,
}: {
  email: string;
  searchParams: SearchParams;
}) {
  const { pedido } = panelQuerySchema.parse(await searchParams);
  let initial = null;
  try {
    initial = await readPanelOrders({ keep: pedido });
  } catch (error) {
    // A tela abre assim mesmo, avisa e continua tentando.
    unstable_rethrow(error);
    const { code } = error as { code?: string };
    console.error("Não foi possível ler os pedidos.", { code });
  }

  return <OrdersPanel email={email} logout={logout} initial={initial} />;
}
