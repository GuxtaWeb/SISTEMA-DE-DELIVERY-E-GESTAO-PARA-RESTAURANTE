"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  OrdersError,
  OrdersScreen,
  OrdersSkeleton,
  SoundButton,
} from "@/components/admin/orders";
import { AdminShell } from "@/components/admin/shell/admin-shell";
import { countPending } from "@/lib/orders/list";
import { nextStatus, previousStatus, canCancel } from "@/lib/orders/status";
import type {
  AdminOrder,
  OrderChange,
  OrderStatus,
  PaymentStatus,
} from "@/types/order";
import { makeOrder, sampleOrders } from "./data";

type Screen = "orders" | "loading" | "error";
type Outcome = "ok" | "stale" | "not_allowed" | "fail";

const STAMPS: Partial<Record<OrderStatus, keyof AdminOrder>> = {
  confirmed: "confirmedAt",
  preparing: "preparingAt",
  ready: "readyAt",
  out: "outAt",
  completed: "completedAt",
  cancelled: "cancelledAt",
};

const CONTROLS = {
  many: "Muitos pedidos",
  none: "Nenhum pedido",
  sample: "Pedidos de exemplo",
  loading: "Carregando",
  error: "Erro",
  one: "Chegar pedido novo",
  three: "Chegar três",
  offline: "Cair a conexão",
  online: "Voltar a conexão",
  stale: "Próxima mudança: recusada por outro aparelho",
  notAllowed: "Próxima mudança: não permitida",
  fail: "Próxima mudança: falha",
  outside: "Mudar um pedido por fora",
};

const delay = () => new Promise((resolve) => setTimeout(resolve, 400));
const logout = async () =>
  window.alert("Isto é só um exemplo: não há sessão para sair.");
const noSubscribe = () => () => {};

export function Example() {
  // Os horários saem do relógio do aparelho: nada é montado no servidor.
  const isBrowser = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  return isBrowser ? <Panel /> : <OrdersSkeleton />;
}

function Panel() {
  const [orders, setOrders] = useState(sampleOrders);
  const [screen, setScreen] = useState<Screen>("orders");
  const [isLive, setIsLive] = useState(true);
  const data = useRef(orders);
  const outcome = useRef<Outcome>("ok");
  const lastNumber = useRef(143);

  function update(next: AdminOrder[]) {
    data.current = next;
    setOrders(next);
  }

  const patch = (id: string, changes: Partial<AdminOrder>) =>
    update(
      data.current.map((order) =>
        order.id === id ? { ...order, ...changes } : order,
      ),
    );

  /** Grava a etapa como o banco faria: marca o horário ou apaga o desfeito. */
  function move(order: AdminOrder, to: OrderStatus) {
    const now = new Date().toISOString();
    const isBack = to === previousStatus(order);
    const stamp = STAMPS[isBack ? order.status : to];
    patch(order.id, {
      status: to,
      ...(stamp && { [stamp]: isBack ? null : now }),
    });
  }

  function takeOutcome() {
    const taken = outcome.current;
    outcome.current = "ok";
    if (taken === "fail") throw new Error("Sem conexão (exemplo)");
    return taken;
  }

  async function changeStatus(
    seen: AdminOrder,
    to: OrderStatus,
  ): Promise<OrderChange<OrderStatus>> {
    await delay();
    const forced = takeOutcome();
    const order = data.current.find(({ id }) => id === seen.id)!;
    if (forced === "stale") {
      const other = nextStatus(order) ?? previousStatus(order)!;
      move(order, other);
      return { result: "stale", status: other };
    }
    if (order.status !== seen.status) {
      return { result: "stale", status: order.status };
    }
    const isAllowed =
      to === nextStatus(order) ||
      to === previousStatus(order) ||
      (to === "cancelled" && canCancel(order.status));
    if (forced === "not_allowed" || !isAllowed) {
      return { result: "not_allowed", status: order.status };
    }
    move(order, to);
    return { result: "ok", status: to };
  }

  async function changePayment(
    seen: AdminOrder,
    to: PaymentStatus,
  ): Promise<OrderChange<PaymentStatus>> {
    await delay();
    const forced = takeOutcome();
    if (forced !== "ok") {
      return { result: forced, status: seen.paymentStatus };
    }
    patch(seen.id, { paymentStatus: to });
    return { result: "ok", status: to };
  }

  function arrive(count: number) {
    const added = Array.from({ length: count }, () =>
      makeOrder(++lastNumber.current + 1, { minutesAgo: 0 }),
    );
    update([...data.current, ...added]);
  }

  /** Só roda no toque: é onde as referências podem ser lidas. */
  function run(key: string) {
    const actions: Record<keyof typeof CONTROLS, () => void> = {
      many: () => {
        setScreen("orders");
        update([
          ...sampleOrders(),
          ...Array.from({ length: 100 }, (_, index) =>
            makeOrder(1000 + index, {
              minutesAgo: 100 + index,
              status: index % 2 ? "preparing" : "completed",
            }),
          ),
        ]);
      },
      none: () => (setScreen("orders"), update([])),
      sample: () => (setScreen("orders"), update(sampleOrders())),
      loading: () => setScreen("loading"),
      error: () => setScreen("error"),
      one: () => arrive(1),
      three: () => arrive(3),
      offline: () => setIsLive(false),
      online: () => setIsLive(true),
      stale: () => (outcome.current = "stale"),
      notAllowed: () => (outcome.current = "not_allowed"),
      fail: () => (outcome.current = "fail"),
      outside: () => {
        const order = data.current.find((each) => nextStatus(each));
        if (order) move(order, nextStatus(order)!);
      },
    };
    actions[key as keyof typeof CONTROLS]?.();
  }

  return (
    <div style={{ "--shell-height": "calc(100dvh - 3rem)" } as object}>
      <div className="flex h-12 items-center justify-between gap-2 border-b border-input bg-accent px-3 text-sm text-accent-foreground">
        <p className="font-semibold">Pedidos de exemplo</p>
        <select
          id="controles"
          aria-label="Controles do exemplo"
          value=""
          onChange={(event) => run(event.target.value)}
          className="h-9 min-w-0 rounded-md border border-input bg-card px-2 text-foreground"
        >
          <option value="">Simular…</option>
          {Object.entries(CONTROLS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <AdminShell
        email="dona.exemplo@restaurante.exemplo"
        logout={logout}
        current="/admin/pedidos"
        pendingCount={screen === "orders" ? countPending(orders) : 0}
        title="Pedidos"
        tools={<SoundButton />}
      >
        {screen === "loading" ? (
          <OrdersSkeleton />
        ) : screen === "error" ? (
          <OrdersError onRetry={() => setScreen("orders")} />
        ) : (
          <OrdersScreen
            orders={orders}
            timeZone="America/Sao_Paulo"
            isLive={isLive}
            changeStatus={changeStatus}
            changePayment={changePayment}
          />
        )}
      </AdminShell>
    </div>
  );
}
