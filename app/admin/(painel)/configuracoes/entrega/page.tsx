import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { DeliveryScreen } from "@/components/admin/settings/delivery-screen";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readDeliveryForm } from "@/services/settings";
import { saveDeliveryAction } from "./actions";

export const metadata: Metadata = { title: "Entrega e retirada" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function DeliveryPage() {
  await requireAdmin();

  return (
    <AdminPage title="Entrega e retirada">
      <Suspense fallback={<FormSkeleton />}>
        <Screen />
      </Suspense>
    </AdminPage>
  );
}

async function Screen() {
  return (
    <DeliveryScreen
      initial={await readDeliveryForm()}
      save={saveDeliveryAction}
    />
  );
}
