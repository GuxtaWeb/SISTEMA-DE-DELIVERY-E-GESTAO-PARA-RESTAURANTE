import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { OrdersProvider } from "@/components/admin/orders/orders-provider";
import { AdminShell } from "@/components/admin/shell/admin-shell";
import { brand as reserve } from "@/config/brand";
import { requireAdmin } from "@/services/auth";
import { getBrand, getRestaurant } from "@/services/restaurant";
import type { Brand } from "@/types/restaurant";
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
    <OrdersProvider logout={logout} operation={await readOperation()}>
      <AdminShell brand={await readBrand()} email={email}>
        {children}
      </AdminShell>
    </OrdersProvider>
  );
}

/** Falhar aqui não derruba o painel: a escuta traz a situação depois. */
async function readOperation() {
  try {
    return (await getRestaurant()).operation;
  } catch (error) {
    unstable_rethrow(error);
    const { code } = error as { code?: string };
    console.error("Não foi possível ler a situação da loja.", { code });
    return null;
  }
}

/** Pelo mesmo motivo, sem o banco vale a marca de reserva. */
async function readBrand(): Promise<Brand> {
  try {
    return await getBrand();
  } catch (error) {
    unstable_rethrow(error);
    return { ...reserve, logo: null };
  }
}
