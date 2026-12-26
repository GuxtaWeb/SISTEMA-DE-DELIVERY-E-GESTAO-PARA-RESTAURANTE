import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { NewZoneLink, ZoneList } from "@/components/admin/zones/zone-list";
import { requireAdmin } from "@/services/auth";
import { readPanelZones } from "@/services/panel-delivery";

export const metadata: Metadata = { title: "Regiões de entrega" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function ZonesPage() {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage
      title="Regiões de entrega"
      tools={<NewZoneLink label="Nova região" />}
    >
      <Suspense fallback={<FormSkeleton />}>
        <Zones />
      </Suspense>
    </AdminPage>
  );
}

async function Zones() {
  const { area, acceptsPickup } = await readPanelZones();
  return <ZoneList area={area} acceptsPickup={acceptsPickup} />;
}
