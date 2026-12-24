import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { SettingsScreen } from "@/components/admin/settings/settings-screen";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readSettingsForm } from "@/services/settings";
import { saveSettingsAction } from "./actions";

export const metadata: Metadata = { title: "Restaurante" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function SettingsPage() {
  await requireAdmin();

  return (
    <AdminPage title="Restaurante">
      <Suspense fallback={<FormSkeleton />}>
        <Settings />
      </Suspense>
    </AdminPage>
  );
}

async function Settings() {
  return (
    <SettingsScreen
      initial={await readSettingsForm()}
      save={saveSettingsAction}
    />
  );
}
