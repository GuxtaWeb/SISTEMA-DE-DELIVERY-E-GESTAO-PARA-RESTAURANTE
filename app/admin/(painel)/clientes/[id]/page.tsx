import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { CustomerDetail } from "@/components/admin/customers/customer-detail";
import { CustomerDetailSkeleton } from "@/components/admin/customers/customer-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { customerPageSchema } from "@/lib/validations/customers";
import { requireAdmin } from "@/services/auth";
import { readCustomer } from "@/services/panel-customers";

// Sem o nome: o título da aba fica no histórico do navegador.
export const metadata: Metadata = { title: "Cliente" };

export const instant = false;

type Props = PageProps<"/admin/clientes/[id]">;

export default async function CustomerPage({ params, searchParams }: Props) {
  await requireAdmin();

  return (
    <AdminPage title="Cliente">
      <Suspense fallback={<CustomerDetailSkeleton />}>
        <Customer params={params} searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function Customer({ params, searchParams }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const page = customerPageSchema.parse((await searchParams).pagina);
  const found = await readCustomer(id, page);
  if (!found) notFound();

  return <CustomerDetail {...found} page={page} />;
}
