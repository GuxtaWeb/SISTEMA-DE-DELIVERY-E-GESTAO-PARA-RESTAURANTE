import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { ZoneEditor } from "@/components/admin/zones/zone-editor";
import { requireAdmin } from "@/services/auth";
import { readPanelZones } from "@/services/panel-delivery";

export const metadata: Metadata = { title: "Editar região" };

export const instant = false;

type Params = PageProps<"/admin/configuracoes/regioes/[id]">["params"];

export default async function EditZonePage({
  params,
}: PageProps<"/admin/configuracoes/regioes/[id]">) {
  await requireAdmin();

  return (
    <AdminPage title="Editar região">
      <Suspense fallback={<FormSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function Editor({ params }: { params: Params }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { area } = await readPanelZones();
  const zone = area.zones.find((found) => found.id === id);

  // Quem não está na lista é decidido no editor, como nas categorias.
  return <ZoneEditor key={id} zone={zone ?? null} area={area} />;
}
