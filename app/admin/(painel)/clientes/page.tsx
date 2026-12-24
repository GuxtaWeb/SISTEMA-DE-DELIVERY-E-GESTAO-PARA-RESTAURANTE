import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerList } from "@/components/admin/customers/customer-list";
import { CustomerListSkeleton } from "@/components/admin/customers/customer-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readCustomers } from "@/services/panel-customers";

export const metadata: Metadata = { title: "Clientes" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function CustomersPage() {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Clientes">
      <Suspense fallback={<CustomerListSkeleton />}>
        <Customers />
      </Suspense>
    </AdminPage>
  );
}

async function Customers() {
  return (
    <CustomerList initial={await readCustomers({ search: "", page: 1 })} />
  );
}
