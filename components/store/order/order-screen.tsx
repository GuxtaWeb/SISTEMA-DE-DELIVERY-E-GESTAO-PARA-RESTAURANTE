import type { ReactNode } from "react";
import { PaperEdge } from "@/components/store/paper-edge";
import { SceneTitle } from "@/components/store/scene-title";
import { formatOrderTime } from "@/lib/orders/time";
import { pixCode } from "@/lib/pix/code";
import type { OrderStatus, PublicOrder } from "@/types/order";
import type { Restaurant } from "@/types/restaurant";
import { OrderProgress } from "./order-progress";
import { OrderReceipt } from "./order-receipt";
import { OrderStage } from "./order-stage";
import { PhoneLink } from "./phone-link";
import { PixPayment } from "./pix-payment";
import { StepAnnouncer } from "./step-announcer";

export { UpdatingNotice } from "./updating-notice";

type Props = {
  order: PublicOrder;
  phone: Restaurant["phone"];
  timeZone: string;
  /** O relógio de quem monta a tela, para saber o que é de hoje. */
  now: number;
  header: ReactNode;
  /** Lugar do aviso de atualização. */
  notice?: ReactNode;
};

const TITLES: Record<OrderStatus, string[]> = {
  pending: ["Recebemos", "seu pedido"],
  confirmed: ["Pedido", "confirmado"],
  preparing: ["Pedido", "em preparo"],
  ready: ["Pronto para", "retirar"],
  out: ["Saiu para", "entrega"],
  completed: ["Pedido", "concluído"],
  cancelled: ["Pedido", "cancelado"],
};

/**
 * A página do pedido. Sem estado próprio nem módulo só do servidor: serve no
 * servidor, que a refaz quando o pedido muda, e no navegador, no exemplo.
 */
export function OrderScreen({
  order,
  phone,
  timeZone,
  now,
  header,
  notice,
}: Props) {
  const { number, status, paymentStatus, scheduledFor, etaMinutes } = order;
  const isCancelled = status === "cancelled";
  const owesPix =
    order.paymentMethod === "pix" &&
    paymentStatus === "pending" &&
    !isCancelled;
  const code =
    owesPix && order.pix
      ? pixCode({
          receiver: order.pix,
          amountCents: order.totalCents,
          orderNumber: number,
        })
      : null;
  const scheduled = scheduledFor && whenText(scheduledFor, timeZone, now);
  const isWaiting =
    status === "pending" || status === "confirmed" || status === "preparing";

  return (
    <>
      <OrderStage status={status} header={header}>
        <p className="mb-1 font-display text-xl text-scene-accent sm:text-2xl">
          Pedido {number}
        </p>
        {/* A chave refaz a entrada quando a situação muda. */}
        <div key={status} className="animate-roll">
          <SceneTitle lines={TITLES[status]} />
        </div>
        <p className="max-w-[38ch] text-base/snug text-balance text-scene-muted sm:max-w-[52ch] sm:text-lg/snug">
          {nowText(order, owesPix, code !== null)}
          {scheduled &&
            (status === "pending" || status === "confirmed") &&
            ` Marcado para ${scheduled}.`}
        </p>
      </OrderStage>
      <PaperEdge side="top" className="text-background" />
      <div className="mx-auto max-w-lg px-5 pt-4 pb-16 sm:px-8 sm:pb-24 lg:max-w-5xl">
        {notice}
        <div className="grid gap-10 pt-4 lg:grid-cols-2 lg:gap-16">
          <div className="min-w-0 space-y-8">
            {owesPix && <PixPayment order={order} code={code} phone={phone} />}
            {isCancelled && (
              <div>
                <p>
                  Se você já pagou ou tem alguma dúvida, fale com o restaurante.
                </p>
                {phone && <PhoneLink phone={phone} />}
              </div>
            )}
            {scheduled && !isCancelled ? (
              <p className="font-semibold">Marcado para {scheduled}</p>
            ) : (
              isWaiting &&
              etaMinutes !== null && (
                <p className="font-semibold">
                  Costuma levar cerca de {etaMinutes} min
                </p>
              )
            )}
            <OrderProgress order={order} timeZone={timeZone} now={now} />
            <p className="text-sm text-pretty text-muted-foreground">
              Guarde o link desta página para acompanhar. Quem tiver o link
              também vê o pedido.
            </p>
          </div>
          <div className="min-w-0 border-t border-dashed border-foreground/30 pt-8 lg:border-t-0 lg:pt-0">
            <OrderReceipt order={order} />
          </div>
        </div>
      </div>
      <StepAnnouncer
        number={number}
        status={status}
        paymentStatus={paymentStatus}
      />
    </>
  );
}

/** O que acontece agora, em uma linha. */
function nowText(
  { status, fulfillment, paymentStatus }: PublicOrder,
  owesPix: boolean,
  hasCode: boolean,
): string {
  switch (status) {
    case "pending":
      if (paymentStatus === "paid") {
        return "Pagamento confirmado. Falta o restaurante confirmar o pedido.";
      }
      if (!owesPix) return "O restaurante ainda vai confirmar.";
      return hasCode
        ? "Pague o Pix abaixo. O restaurante confirma o recebimento e o preparo começa."
        : "Combine o Pix com o restaurante. O preparo começa quando ele confirmar o recebimento.";
    case "confirmed":
      return owesPix
        ? "Falta o restaurante confirmar o recebimento do Pix."
        : "O preparo vem a seguir.";
    case "preparing":
      return "A cozinha está preparando tudo.";
    case "ready":
      return "É só buscar no balcão.";
    case "out":
      return "O pedido está a caminho.";
    case "completed":
      return fulfillment === "delivery"
        ? "Entrega feita. Bom apetite."
        : "Retirada feita. Bom apetite.";
    case "cancelled":
      return "Este pedido não segue adiante.";
  }
}

/** Dia e hora. "Hoje" é o que `formatOrderTime` deixa sem data. */
function whenText(iso: string, timeZone: string, now: number): string {
  const text = formatOrderTime(iso, timeZone, now);
  return text.includes(",") ? text : `hoje, ${text}`;
}
