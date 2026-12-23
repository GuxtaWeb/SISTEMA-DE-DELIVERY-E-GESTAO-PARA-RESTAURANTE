"use client";

import { ScreenError } from "@/components/admin/shell/screen-error";

/** Quando nem a moldura abre (banco fora, por exemplo). */
export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <main className="flex min-h-svh flex-col justify-center">
      <ScreenError retry={retry} />
    </main>
  );
}
