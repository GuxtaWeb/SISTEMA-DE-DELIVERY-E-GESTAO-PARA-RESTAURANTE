"use client";

import { useEffect, useRef } from "react";
import { statusText } from "@/lib/orders/status";
import { announce } from "@/lib/utils/announce";
import type { OrderStatus, PaymentStatus } from "@/types/order";

type Props = {
  number: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
};

/** Conta em voz alta o que mudou com a página aberta. Na abertura, nada. */
export function StepAnnouncer({ number, status, paymentStatus }: Props) {
  const seen = useRef({ status, paymentStatus });

  useEffect(() => {
    const before = seen.current;
    seen.current = { status, paymentStatus };

    const news = [
      before.status !== status && `${statusText(status)}.`,
      before.paymentStatus !== paymentStatus &&
        (paymentStatus === "paid"
          ? "Pagamento confirmado."
          : "Pagamento ainda não confirmado."),
    ].filter(Boolean);
    if (news.length > 0) announce(`Pedido ${number}: ${news.join(" ")}`);
  }, [number, status, paymentStatus]);

  return null;
}
