import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { ZoneEditor } from "@/components/admin/zones/zone-editor";
import { requireAdmin } from "@/services/auth";
import { readPanelZones } from "@/services/panel-delivery";

export const metadata: Metadata = { title: "Nova região" };

export const instant = false;

export default async function NewZonePage() {
  await requireAdmin();

  return (
    <AdminPage title="Nova região">
      <Suspense fallback={<FormSkeleton />}>
        <Editor />
      </Suspense>
    </AdminPage>
  );
}

async function Editor() {
  const { area } = await readPanelZones();
  return <ZoneEditor area={area} />;
}
