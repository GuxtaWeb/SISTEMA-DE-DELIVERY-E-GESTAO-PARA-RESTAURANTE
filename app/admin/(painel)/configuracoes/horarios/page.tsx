import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/admin/settings/form-skeleton";
import { HoursScreen } from "@/components/admin/settings/hours-screen";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { requireAdmin } from "@/services/auth";
import { readWeek } from "@/services/settings";
import { saveWeekAction } from "../actions";

export const metadata: Metadata = { title: "Horários" };

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function HoursPage() {
  await requireAdmin();

  return (
    <AdminPage title="Horários">
      <Suspense fallback={<FormSkeleton />}>
        <Week />
      </Suspense>
    </AdminPage>
  );
}

async function Week() {
  return <HoursScreen initial={await readWeek()} save={saveWeekAction} />;
}
