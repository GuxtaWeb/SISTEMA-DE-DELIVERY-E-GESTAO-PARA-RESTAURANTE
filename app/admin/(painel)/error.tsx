"use client";

import { useEffect } from "react";
import { OrdersError } from "@/components/admin/orders";

/** Um tablet sem ninguém por perto precisa voltar sozinho. */
const RETRY_MS = 30_000;

export default function PanelError({ retry }: { retry: () => void }) {
  useEffect(() => {
    const timer = setInterval(retry, RETRY_MS);
    return () => clearInterval(timer);
  }, [retry]);

  return (
    <main>
      <OrdersError onRetry={retry} />
    </main>
  );
}
