import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { PaymentScreen } from "@/components/admin/settings/payment-screen";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readPaymentForm } from "@/services/settings";
import { savePaymentAction } from "./actions";

export const metadata: Metadata = { title: "Pagamento" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function PaymentPage() {
  await requireAdmin();

  return (
    <AdminPage title="Pagamento">
      <Suspense fallback={<FormSkeleton />}>
        <Screen />
      </Suspense>
    </AdminPage>
  );
}

async function Screen() {
  return (
    <PaymentScreen initial={await readPaymentForm()} save={savePaymentAction} />
  );
}
