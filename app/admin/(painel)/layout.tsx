import type { ReactNode } from "react";
import { OrdersProvider } from "@/components/admin/orders/orders-provider";
import { AdminShell } from "@/components/admin/shell/admin-shell";
import { requireAdmin } from "@/services/auth";
import { logout } from "./actions";

export const instant = false;

/**
 * A moldura e a escuta dos pedidos. O layout não roda de novo ao navegar: cada
 * página continua conferindo quem é.
 */
export default async function PanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { email } = await requireAdmin();

  return (
    <OrdersProvider logout={logout}>
      <AdminShell email={email}>{children}</AdminShell>
    </OrdersProvider>
  );
}
