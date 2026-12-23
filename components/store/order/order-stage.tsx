import type { ReactNode } from "react";
import { Stage } from "@/components/store/stage";
import { scenes, type SceneId } from "@/lib/scenes/scenes";
import type { OrderStatus } from "@/types/order";

/** A cena acompanha a etapa. */
const SCENES: Record<OrderStatus, SceneId> = {
  pending: "brasa",
  confirmed: "brasa",
  preparing: "milho",
  ready: "couve",
  out: "couve",
  completed: "goiaba",
  cancelled: "mare",
};

const layers = [...new Set(Object.values(SCENES))].map((key) => ({
  key,
  palette: scenes[key].palette,
}));

/** O palco da página do pedido, o mesmo enquanto ele carrega. */
export function OrderStage({
  status,
  header,
  children,
}: {
  status: OrderStatus;
  header: ReactNode;
  children: ReactNode;
}) {
  return (
    <Stage
      layers={layers}
      activeKey={SCENES[status]}
      header={header}
      // Não é a tela cheia: o papel já aparece embaixo, no celular.
      className="h-[min(40rem,78svh)] min-h-120"
    >
      {children}
    </Stage>
  );
}
