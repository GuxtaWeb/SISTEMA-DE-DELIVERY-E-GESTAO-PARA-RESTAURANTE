"use client";

import { AdminPage } from "@/components/admin/shell/admin-page";
import { ScreenError } from "@/components/admin/shell/screen-error";

export default function PanelError({ retry }: { retry: () => void }) {
  return (
    <AdminPage title="Algo deu errado">
      <ScreenError retry={retry} />
    </AdminPage>
  );
}
