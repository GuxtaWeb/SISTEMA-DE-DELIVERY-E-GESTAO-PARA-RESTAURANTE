"use client";

import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { useMinute } from "@/hooks/use-minute";
import { localDay } from "@/lib/orders/day";
import { viewOf, type OrderView } from "@/lib/orders/list";
import { canCancel, needsPixWarning, nextStatus } from "@/lib/orders/status";
import type { AdminOrder, OrderStatus } from "@/types/order";
import { ActionBar } from "./action-bar";
import { CancelOrder } from "./cancel-order";
import { DayPicker, type ClosedDay } from "./day-picker";
import { OrderAlerts } from "./order-alerts";
import { OrderDetail } from "./order-detail";
import { OrderList } from "./order-list";
import { useOrders } from "./orders-source";
import styles from "./orders.module.css";
import { OrdersSkeleton } from "./orders-states";
import { PixWarning } from "./pix-warning";
import { useSelectedNumber } from "./use-selected-number";

/** O próximo passo nasce sob o dedo: o segundo toque de um toque duplo não vale. */
const SETTLE_MS = 600;

const NONE: AdminOrder[] = [];

const VIEWS: [OrderView, string][] = [
  ["open", "Em andamento"],
  ["closed", "Encerrados"],
];

/** A tela de Pedidos, com o que vem do `OrdersSource` em volta. */
export function OrdersScreen() {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  const source = useOrders();
  const orders = source.orders ?? NONE;
  const { timeZone, day, saving, notices, dismiss, setOpenOrder, takeFocus } =
    source;
  const now = useMinute()?.getTime() ?? null;
  const url = useSelectedNumber();
  const selected = orders.find(({ number }) => number === url.number) ?? null;
  const selectedId = selected?.id ?? null;

  const [view, setView] = useState<OrderView>(() =>
    selected ? viewOf(selected.status) : "open",
  );
  // A aba acompanha o pedido aberto, também o que veio de outra tela.
  const [viewedId, setViewedId] = useState(selectedId);
  if (viewedId !== selectedId) {
    setViewedId(selectedId);
    if (selected) setView(viewOf(selected.status));
  }

  // A pergunta vale para um pedido e uma etapa: o que mudar em outro aparelho a fecha.
  const [asked, setAsked] = useState<{ id: string; to: OrderStatus } | null>(
    null,
  );
  const isAsking =
    asked !== null &&
    selected?.id === asked.id &&
    nextStatus(selected) === asked.to &&
    needsPixWarning(selected, asked.to);
  if (asked && !isAsking) setAsked(null);

  const nextRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const listTitleRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement | null>(null);
  const openedByUser = useRef(false);
  const previousId = useRef(selectedId);
  const settledAt = useRef(0);

  // Escondida ao trocar de tela, ela não pode, na volta, roubar o foco.
  useLayoutEffect(
    () => () => {
      previousId.current = null;
      openedByUser.current = false;
      focused.current = null;
    },
    [],
  );

  // A resposta que chegar com a tela escondida é a de "outro pedido aberto".
  useLayoutEffect(() => {
    setOpenOrder(selectedId);
    return () => setOpenOrder(null);
  }, [selectedId, setOpenOrder]);

  // Aberto é visto.
  useLayoutEffect(() => {
    if (selectedId) dismiss([selectedId]);
  }, [selectedId, orders, dismiss]);

  // Abrir leva o foco ao detalhe; fechar devolve à linha.
  useEffect(() => {
    const before = previousId.current;
    previousId.current = selectedId;
    const isAsked = selected !== null && takeFocus(selected.number);
    if (selectedId && (openedByUser.current || isAsked)) {
      titleRef.current?.focus();
    }
    openedByUser.current = false;
    if (!selectedId && before) {
      (findRow(before) ?? listTitleRef.current)?.focus();
    }
    // Só a troca de pedido mexe no foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  /** O segundo toque de um toque duplo não vale. */
  const isSettling = () => Date.now() - settledAt.current < SETTLE_MS;

  function move(order: AdminOrder, to: OrderStatus) {
    if (!isSettling()) void source.move(order, to);
  }

  /** Com o Pix sem confirmação, pergunta antes. Não impede: só avisa. */
  function change(order: AdminOrder, to: OrderStatus) {
    if (!needsPixWarning(order, to)) return move(order, to);
    if (!saving[order.id] && !isSettling()) setAsked({ id: order.id, to });
  }

  function togglePayment(order: AdminOrder) {
    if (!isSettling()) void source.togglePayment(order);
  }

  const isDayMissing = Boolean(day && (day.isLoading || day.hasFailed));
  // Encerrados de outro dia não se misturam, nem o que ficou aberto na tela.
  const listed = day
    ? orders.filter(
        (order) =>
          viewOf(order.status) === "open" ||
          (!isDayMissing && closedDay(order, timeZone, day) === day.selected),
      )
    : orders;

  const savingSelected = selected ? (saving[selected.id] ?? null) : null;
  const barNotice = notices.find(
    ({ orderId, isElsewhere }) => !isElsewhere && orderId === selectedId,
  );

  return (
    <div className={styles.screen}>
      <OrderAlerts onSelect={select} onDismiss={focusTitle} />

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
          <div className="flex gap-2 p-2 max-[19rem]:flex-col">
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
                  {key === "closed" && isDayMissing
                    ? "…"
                    : listed.filter(({ status }) => viewOf(status) === key)
                        .length}
                </span>
              </Button>
            ))}
          </div>
          {view === "closed" && day && <DayPicker day={day} />}
          {view === "closed" && day?.isLoading ? (
            <p role="status" className="px-4 py-10 text-center">
              Carregando os pedidos do dia…
            </p>
          ) : view === "closed" && day?.hasFailed ? (
            <div role="alert" className="px-4 py-10 text-center">
              <p className="text-pretty">
                Não conseguimos carregar os pedidos deste dia.
              </p>
              <Button size="lg" className="mt-4" onClick={day.onRetry}>
                Tentar de novo
              </Button>
            </div>
          ) : (
            <OrderList
              orders={listed}
              view={view}
              selectedId={selectedId}
              timeZone={timeZone}
              now={now}
              closedEmptyText={day && emptyText(day)}
              onSelect={select}
            />
          )}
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
                        // Já respondeu à pergunta: não é um toque duplo.
                        onConfirm={() => void source.move(selected, "cancelled")}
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
                nextRef={nextRef}
                onChange={(to) => change(selected, to)}
              />
              <PixWarning
                order={selected}
                to={isAsking ? asked.to : null}
                onClose={() => setAsked(null)}
                // Sem próxima etapa, o botão sumiu.
                finalFocus={() => nextRef.current ?? titleRef.current}
                onConfirm={(to) => {
                  setAsked(null);
                  move(selected, to);
                }}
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

/** Sem horário, acabou de ser encerrado nesta tela. */
export function closedDay(
  { status, completedAt, cancelledAt }: AdminOrder,
  timeZone: string,
  { today }: ClosedDay,
) {
  // O reembolsado tem os dois horários, e a lista do dia o traz pelo cancelamento.
  const at = status === "cancelled" ? cancelledAt : completedAt;
  return at ? localDay(new Date(at), timeZone) : today;
}

const emptyText = ({ selected, today }: ClosedDay) =>
  selected === today
    ? "Nenhum pedido encerrado hoje. Os concluídos e cancelados ficam aqui."
    : "Nenhum pedido encerrado neste dia.";
