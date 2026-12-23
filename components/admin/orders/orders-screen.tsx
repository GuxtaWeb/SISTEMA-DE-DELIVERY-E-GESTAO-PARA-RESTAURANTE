"use client";

import { BellRing, WifiOff, X } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/calculations/money";
import { dismiss, receive, watch } from "@/lib/orders/arrivals";
import { viewOf, type OrderView } from "@/lib/orders/list";
import { canCancel, statusText } from "@/lib/orders/status";
import { announce } from "@/lib/utils/announce";
import type {
  AdminOrder,
  OrderChange,
  OrderStatus,
  PaymentStatus,
} from "@/types/order";
import { ActionBar } from "./action-bar";
import { CancelOrder } from "./cancel-order";
import { OrderDetail } from "./order-detail";
import { OrderList } from "./order-list";
import styles from "./orders.module.css";
import { OrdersSkeleton } from "./orders-states";
import { playArrival } from "./sound";
import { useNow } from "./use-now";
import { useSelectedNumber } from "./use-selected-number";

type Props = {
  orders: AdminOrder[];
  timeZone: string;
  /** Falso mostra o selo de que a tela só confere de tempos em tempos. */
  isLive: boolean;
  /**
   * A promessa só resolve depois que `orders` já traz a mudança. Erro lançado
   * significa que não salvou.
   */
  changeStatus: (
    order: AdminOrder,
    to: OrderStatus,
  ) => Promise<OrderChange<OrderStatus>>;
  /** Mesmo trato de `changeStatus`. */
  changePayment: (
    order: AdminOrder,
    to: PaymentStatus,
  ) => Promise<OrderChange<PaymentStatus>>;
};

/** O próximo passo nasce sob o dedo: o segundo toque de um toque duplo não vale. */
const SETTLE_MS = 600;

const VIEWS: [OrderView, string][] = [
  ["open", "Em andamento"],
  ["closed", "Encerrados"],
];

type Saving = OrderStatus | "payment";
/** `isElsewhere`: a resposta chegou com outro pedido aberto. */
type Notice = {
  orderId: string;
  number: number;
  text: string;
  isElsewhere: boolean;
};

export function OrdersScreen(props: Props) {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <Orders {...props} />
    </Suspense>
  );
}

function Orders({
  orders,
  timeZone,
  isLive,
  changeStatus,
  changePayment,
}: Props) {
  const now = useNow();
  const url = useSelectedNumber();
  const selected = orders.find(({ number }) => number === url.number) ?? null;
  const selectedId = selected?.id ?? null;

  const [view, setView] = useState<OrderView>(() =>
    selected ? viewOf(selected.status) : "open",
  );
  const [saving, setSaving] = useState<Record<string, Saving>>({});
  const [notices, setNotices] = useState<Notice[]>([]);

  const [arrivals, setArrivals] = useState(() => watch(orders));
  if (arrivals.orders !== orders) setArrivals(receive(arrivals, orders));
  // Aberto é visto.
  if (selectedId && arrivals.fresh.includes(selectedId)) {
    setArrivals(dismiss(arrivals, [selectedId]));
  }
  const fresh = orders
    .filter(
      ({ id, status }) => status === "pending" && arrivals.fresh.includes(id),
    )
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  // Trocar de pedido apaga o aviso da barra.
  const [noticeFor, setNoticeFor] = useState(selectedId);
  if (noticeFor !== selectedId) {
    setNoticeFor(selectedId);
    setNotices(notices.filter(({ isElsewhere }) => isElsewhere));
  }

  const titleRef = useRef<HTMLHeadingElement>(null);
  const listTitleRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement | null>(null);
  const openedByUser = useRef(false);
  const previousId = useRef(selectedId);
  const currentId = useRef(selectedId);
  const settledAt = useRef(0);
  const inFlight = useRef(new Set<string>());

  const { batch } = arrivals;
  useEffect(() => {
    if (batch.length === 0) return;
    announce(describeArrivals(batch));
    void playArrival();
  }, [batch]);

  // Abrir leva o foco ao detalhe; fechar devolve à linha.
  useEffect(() => {
    currentId.current = selectedId;
    const before = previousId.current;
    previousId.current = selectedId;
    if (selectedId && openedByUser.current) titleRef.current?.focus();
    openedByUser.current = false;
    if (!selectedId && before) {
      (findRow(before) ?? listTitleRef.current)?.focus();
    }
  }, [selectedId]);

  // Ao abrir, ao salvar ou quando outro aparelho muda o pedido, os botões são outros.
  const selectedStatus = selected?.status;
  const selectedPayment = selected?.paymentStatus;
  useLayoutEffect(() => {
    settledAt.current = Date.now();
  }, [selectedId, selectedStatus, selectedPayment]);

  // A linha que muda de grupo é montada de novo, e o botão usado some com a
  // última etapa: quem tinha o foco não pode ficar sem ele.
  useLayoutEffect(() => {
    const lost = focused.current;
    if (!lost || lost.isConnected) return;
    focused.current = null;
    if (document.activeElement !== document.body) return;
    const id = lost.dataset.order;
    const row = id && findRow(id);
    if (row) row.focus();
    else if (id) listTitleRef.current?.focus();
    else focusTitle();
  }, [orders]);

  function findRow(id: string) {
    return listRef.current?.querySelector<HTMLElement>(`[data-order="${id}"]`);
  }

  /** O título do que está na tela: no celular, a lista some com o detalhe aberto. */
  function focusTitle() {
    (titleRef.current ?? listTitleRef.current)?.focus({ preventScroll: true });
  }

  function select(order: AdminOrder) {
    openedByUser.current = true;
    setView(viewOf(order.status));
    if (order.id === selectedId) titleRef.current?.focus();
    else url.open(order.number, selected !== null);
  }

  function trackFocus(event: FocusEvent<HTMLElement>) {
    focused.current = event.target;
  }

  function releaseFocus({ target }: FocusEvent<HTMLElement>) {
    // Só depois se sabe se ele saiu da página ou se o foco é que saiu dele.
    queueMicrotask(() => {
      if (target.isConnected && focused.current === target) {
        focused.current = null;
      }
    });
  }

  const dropNotice = (id: string) =>
    setNotices((all) => all.filter(({ orderId }) => orderId !== id));

  async function save<Status>(
    order: AdminOrder,
    saving: Saving,
    send: () => Promise<OrderChange<Status>>,
    text: (status: Status) => string,
  ) {
    const { id, number } = order;
    const isSettling = Date.now() - settledAt.current < SETTLE_MS;
    if (inFlight.current.has(id) || isSettling) return;

    inFlight.current.add(id);
    // Os avisos de outros pedidos só saem quando a pessoa os dispensa.
    dropNotice(id);
    setSaving((all) => ({ ...all, [id]: saving }));

    const tell = (text: string) => {
      const isElsewhere = currentId.current !== id;
      setNotices((all) => [
        ...all.filter(({ orderId }) => orderId !== id),
        { orderId: id, number, text, isElsewhere },
      ]);
    };

    try {
      const { result, status } = await send();
      if (result === "ok") {
        announce(`Pedido ${number}: ${text(status)}.`);
      } else if (result === "stale") {
        tell(
          `Outro aparelho já mudou este pedido. Agora está em: ${text(status)}.`,
        );
      } else {
        tell("Essa mudança não é permitida. Nada foi alterado.");
      }
    } catch (error) {
      unstable_rethrow(error);
      const current =
        saving === "payment"
          ? `O pagamento continua: ${paymentLabel(order.paymentStatus)}`
          : `O pedido continua: ${statusText(order.status)}`;
      tell(`Não salvou. ${current}. Tente de novo.`);
    } finally {
      inFlight.current.delete(id);
      setSaving((all) => {
        const rest = { ...all };
        delete rest[id];
        return rest;
      });
    }
  }

  const move = (order: AdminOrder, to: OrderStatus) =>
    save(order, to, () => changeStatus(order, to), statusText);

  const togglePayment = (order: AdminOrder) =>
    save(
      order,
      "payment",
      () =>
        changePayment(
          order,
          order.paymentStatus === "paid" ? "pending" : "paid",
        ),
      paymentLabel,
    );

  const savingSelected = selected ? (saving[selected.id] ?? null) : null;
  const barNotice = notices.find(
    ({ orderId, isElsewhere }) => !isElsewhere && orderId === selectedId,
  );

  return (
    <div className={styles.screen}>
      <div role="status">
        {!isLive && (
          <p className={styles.offline}>
            <WifiOff
              className="size-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Sem tempo real. Conferindo a cada 30 segundos.
          </p>
        )}
      </div>

      {fresh.length > 0 && (
        <div className={`${styles.banner} animate-roll`}>
          <BellRing
            className="size-6 shrink-0 max-sm:hidden"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <ArrivalText orders={fresh} />
          <Button
            variant="secondary"
            size="lg"
            className="px-4"
            onClick={() => select(fresh[0])}
          >
            Ver pedido
          </Button>
          <Button
            variant="bare"
            size="icon-lg"
            aria-label="Dispensar aviso de pedido novo"
            onClick={() => {
              setArrivals(dismiss(arrivals));
              focusTitle();
            }}
          >
            <X strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      )}

      <div role="alert">
        {notices.map(({ orderId, number, text, isElsewhere }) => {
          const order = orders.find(({ id }) => id === orderId);
          return (
            isElsewhere && (
              <div key={orderId} className={styles.elsewhere}>
                <p className="min-w-0 flex-1 basis-60 font-semibold wrap-anywhere">
                  Pedido {number}: {text}
                </p>
                {order && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      dropNotice(orderId);
                      select(order);
                    }}
                  >
                    Ver pedido {number}
                  </Button>
                )}
                <Button
                  variant="bare"
                  size="icon-lg"
                  aria-label={`Dispensar aviso do pedido ${number}`}
                  onClick={() => {
                    dropNotice(orderId);
                    focusTitle();
                  }}
                >
                  <X strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            )
          );
        })}
      </div>

      <div
        className={styles.panes}
        data-open={selected ? true : undefined}
        onFocus={trackFocus}
        onBlur={releaseFocus}
      >
        <div ref={listRef} className={styles.list}>
          <h2 ref={listTitleRef} tabIndex={-1} className="sr-only">
            Lista de pedidos
          </h2>
          <div className="flex gap-2 p-2">
            {VIEWS.map(([key, label]) => (
              <Button
                key={key}
                variant={view === key ? "secondary" : "ghost"}
                className="min-h-11 flex-1 aria-pressed:border-input"
                aria-pressed={view === key}
                onClick={() => setView(key)}
              >
                {label}
                <span className="tabular-nums">
                  {orders.filter(({ status }) => viewOf(status) === key).length}
                </span>
              </Button>
            ))}
          </div>
          <OrderList
            orders={orders}
            view={view}
            selectedId={selectedId}
            timeZone={timeZone}
            now={now}
            onSelect={select}
          />
        </div>

        <div className={styles.detail}>
          {selected ? (
            <div key={selected.id} className="contents">
              <div className={styles.scroll}>
                <OrderDetail
                  order={selected}
                  timeZone={timeZone}
                  now={now}
                  titleRef={titleRef}
                  isSavingPayment={savingSelected === "payment"}
                  isBusy={savingSelected !== null}
                  onBack={url.close}
                  onTogglePayment={() => togglePayment(selected)}
                  cancel={
                    canCancel(selected.status) && (
                      <CancelOrder
                        order={selected}
                        isSaving={savingSelected === "cancelled"}
                        isBusy={savingSelected !== null}
                        afterRef={titleRef}
                        onConfirm={() => move(selected, "cancelled")}
                      />
                    )
                  }
                />
              </div>
              <ActionBar
                order={selected}
                savingTo={savingSelected === "payment" ? null : savingSelected}
                isBusy={savingSelected !== null}
                notice={barNotice?.text ?? null}
                onChange={(to) => move(selected, to)}
              />
            </div>
          ) : (
            orders.length > 0 && (
              <p className="m-auto max-w-72 p-6 text-center text-lg text-pretty text-muted-foreground">
                Escolha um pedido na lista para ver os itens e avançar o
                preparo.
              </p>
            )
          )}
        </div>
      </div>
    </div>
  );
}

/** O mesmo texto do aviso falado, em duas linhas: o valor nunca é cortado. */
function ArrivalText({ orders }: { orders: AdminOrder[] }) {
  const [{ number, customerName, totalCents }] = orders;
  return (
    <p className="min-w-0 flex-1 text-lg leading-tight font-bold">
      {orders.length > 1 ? (
        describeArrivals(orders)
      ) : (
        <>
          <span className="block">Pedido novo: {number}</span>
          <span className="flex gap-x-2 text-base font-semibold">
            <span className="truncate">{customerName}</span>
            <span className="shrink-0 tabular-nums">
              {formatBRL(totalCents)}
            </span>
          </span>
        </>
      )}
    </p>
  );
}

const paymentLabel = (status: PaymentStatus) =>
  status === "paid" ? "pago" : "a receber";

function describeArrivals(orders: AdminOrder[]): string {
  if (orders.length > 1) return `${orders.length} pedidos novos`;
  const [{ number, customerName, totalCents }] = orders;
  return `Pedido novo: ${number}, ${customerName}, ${formatBRL(totalCents)}`;
}
