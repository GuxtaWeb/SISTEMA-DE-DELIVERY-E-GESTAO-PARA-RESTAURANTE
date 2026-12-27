import { CalendarClock, ChevronLeft, Phone } from "lucide-react";
import type { ReactNode, Ref } from "react";
import tape from "@/components/admin/admin-screen.module.css";
import { Button } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { formatBRL } from "@/lib/calculations/money";
import { describeAddress } from "@/lib/checkout/address-text";
import { customerText } from "@/lib/orders/customer";
import { viewOf } from "@/lib/orders/list";
import {
  changeToTakeCents,
  itemTotalCents,
  paymentText,
} from "@/lib/orders/payment";
import { statusText } from "@/lib/orders/status";
import {
  formatOrderTime,
  formatScheduled,
  formatWaiting,
  waitingMinutes,
} from "@/lib/orders/time";
import { maskPhone } from "@/lib/utils/masks";
import type { AdminOrder, AdminOrderItem } from "@/types/order";

type Props = {
  order: AdminOrder;
  timeZone: string;
  now: number | null;
  titleRef: Ref<HTMLHeadingElement>;
  isSavingPayment: boolean;
  isBusy: boolean;
  onBack: () => void;
  onTogglePayment: () => void;
  /** O botão de cancelar, quando ainda dá. */
  cancel: ReactNode;
};

export function OrderDetail({
  order,
  timeZone,
  now,
  titleRef,
  isSavingPayment,
  isBusy,
  onBack,
  onTogglePayment,
  cancel,
}: Props) {
  const change = changeToTakeCents(order);
  const waiting =
    viewOf(order.status) === "open" && !order.scheduledFor && now !== null
      ? waitingMinutes(order.createdAt, now)
      : null;
  const isPaid = order.paymentStatus === "paid";

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-6 md:px-6">
      <Button
        variant="bare"
        size="lg"
        className="-ml-4 md:hidden"
        onClick={onBack}
      >
        <ChevronLeft strokeWidth={1.75} aria-hidden="true" />
        Pedidos
      </Button>

      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 md:gap-x-4 md:pt-4">
        <h2
          ref={titleRef}
          tabIndex={-1}
          className="rounded-md font-display text-5xl leading-none max-[19rem]:text-3xl md:text-6xl tabular-nums focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <span className="sr-only">Pedido </span>
          {order.number}
        </h2>
        <p className="min-w-0 flex-1 basis-40 leading-snug">
          <strong
            className={`block text-lg md:text-xl ${order.status === "pending" ? "text-accent-foreground" : ""}`}
          >
            {statusText(order.status)}
          </strong>
          {order.scheduledFor && (
            <span className="my-1 flex w-fit items-center gap-2 rounded-md bg-accent px-2 py-1 text-lg font-bold text-accent-foreground tabular-nums">
              <CalendarClock
                className="size-5 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              Marcado para {formatScheduled(order.scheduledFor, timeZone, now)}
            </span>
          )}
          <span className="block text-muted-foreground tabular-nums">
            {order.scheduledFor && "Feito: "}
            {formatOrderTime(order.createdAt, timeZone, now)}
            {waiting !== null &&
              `, ${waiting < 1 ? "" : "espera "}${formatWaiting(waiting)}`}
          </span>
        </p>
      </header>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4">
        <p className="min-w-0 text-lg font-semibold wrap-anywhere">
          {customerText(order.customerName)}
        </p>
        {order.customerPhone !== null && (
          <a
            href={`tel:+55${order.customerPhone}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-md font-semibold tabular-nums underline underline-offset-4 focus-visible:outline-2"
          >
            <Phone className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {maskPhone(order.customerPhone)}
          </a>
        )}
      </div>

      <ul aria-label="Itens" className="mt-3 border-t-2 border-foreground">
        {order.items.map((item) => (
          <Item key={item.id} item={item} />
        ))}
      </ul>

      <Section
        title={order.fulfillment === "delivery" ? "Entrega" : "Retirada"}
      >
        {order.fulfillment === "delivery" ? (
          <address className="text-lg not-italic wrap-anywhere">
            {(order.address
              ? describeAddress(order.address)
              : ["Endereço apagado"]
            ).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
            {order.deliveryZoneName && (
              <span className="block text-base text-muted-foreground">
                Região: {order.deliveryZoneName}
              </span>
            )}
          </address>
        ) : (
          <p className="text-lg">Retirada no balcão.</p>
        )}
      </Section>

      <Section title="Pagamento">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg font-semibold">{paymentText(order)}</p>
          {(isPaid || order.status !== "cancelled") && (
            // Um botão só, para o foco ficar nele quando o texto troca.
            <Button
              variant={isPaid ? "ghost" : "outline"}
              size="lg"
              className={`aria-disabled:opacity-50 ${wrap.button}`}
              aria-disabled={isBusy || undefined}
              aria-label={
                isPaid && !isSavingPayment ? "Desfazer pagamento" : undefined
              }
              onClick={onTogglePayment}
            >
              {isSavingPayment
                ? "Salvando…"
                : isPaid
                  ? "Desfazer"
                  : "Marcar como pago"}
            </Button>
          )}
        </div>
        {change !== null && (
          <p className="mt-1 text-lg">
            Troco para {formatBRL(order.changeForCents!)}:{" "}
            <strong>levar {formatBRL(change)}</strong>
          </p>
        )}
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 max-[19rem]:grid-cols-1 tabular-nums">
          <Value label="Subtotal" value={formatBRL(order.subtotalCents)} />
          {order.discountCents > 0 && (
            <Value
              label="Promoções"
              value={`- ${formatBRL(order.discountCents)}`}
            />
          )}
          {order.fulfillment === "delivery" && (
            <Value
              label="Taxa de entrega"
              value={
                order.deliveryFeeCents === 0
                  ? "Grátis"
                  : formatBRL(order.deliveryFeeCents)
              }
            />
          )}
          <dt className="border-t border-border pt-1 text-xl font-bold">
            Total
          </dt>
          <dd className="border-t border-border pt-1 pl-4 text-right text-xl font-bold">
            {formatBRL(order.totalCents)}
          </dd>
        </dl>
      </Section>

      {cancel && <div className="mt-6 flex justify-center">{cancel}</div>}
    </div>
  );
}

function Item({ item }: { item: AdminOrderItem }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-border py-3">
      <span className="min-w-10 text-2xl leading-7 font-bold tabular-nums">
        {item.quantity}×
      </span>
      <div className="min-w-0 wrap-anywhere">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="min-w-0 text-xl leading-7 font-semibold">{item.name}</p>
          <p className="ml-auto text-muted-foreground tabular-nums">
            {formatBRL(itemTotalCents(item))}
          </p>
        </div>
        {item.options.length > 0 && (
          <>
            {item.quantity > 1 && (
              <p className="mt-1 text-sm font-bold">Em cada um:</p>
            )}
            <ul className="text-lg leading-snug">
              {item.options.map((option) => (
                <li
                  key={option.id}
                  className={option.kind === "removal" ? "font-bold" : ""}
                >
                  {option.quantity > 1 && `${option.quantity} × `}
                  {option.name}
                </li>
              ))}
            </ul>
          </>
        )}
        {item.note && (
          <p
            className={`${tape.tape} text-lg font-semibold`}
            style={{ margin: "0.5rem 0 0" }}
          >
            <span className="sr-only">Observação: </span>
            {item.note}
          </p>
        )}
      </div>
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="mb-1 font-semibold text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd className="pl-4 text-right">{value}</dd>
    </>
  );
}
