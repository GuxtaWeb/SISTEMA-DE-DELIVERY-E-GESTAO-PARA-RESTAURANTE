import type { ReactNode } from "react";
import { PaperEdge } from "@/components/store/paper-edge";
import { OrderStage } from "./order-stage";

export function OrderSkeleton({ header }: { header: ReactNode }) {
  return (
    <>
      <OrderStage status="pending" header={header}>
        <p role="status" className="mb-10 text-scene-muted">
          Buscando o seu pedido…
        </p>
      </OrderStage>
      <PaperEdge side="top" className="text-background" />
      <div className="min-h-svh" />
    </>
  );
}
