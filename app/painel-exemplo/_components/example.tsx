"use client";

import { useRef, useState } from "react";
import { leaveGuard } from "@/components/admin/leave-guard";
import {
  OrdersError,
  OrdersScreen,
  OrdersSkeleton,
} from "@/components/admin/orders";
import { OrdersSource } from "@/components/admin/orders/orders-source";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { AdminShell } from "@/components/admin/shell/admin-shell";
import { navGroups, type NavGroup } from "@/components/admin/shell/nav-links";
import { useIsBrowser } from "@/hooks/use-is-browser";
import { nextStatus, previousStatus, canCancel } from "@/lib/orders/status";
import type {
  AdminOrder,
  OrderChange,
  OrderStatus,
  PaymentStatus,
} from "@/types/order";
import type {
  Brand,
  Operation,
  OperationMode,
  Weekday,
} from "@/types/restaurant";
import { makeOrder, sampleOrders } from "./data";
import { FinanceExample } from "./finance-example";
import { Pieces } from "./pieces";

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
  stuck: "Falhar a leitura",
  expire: "Vencer a entrada",
  menu: "Menu cheio ou só o de hoje",
  stale: "Próxima mudança: recusada por outro aparelho",
  notAllowed: "Próxima mudança: não permitida",
  fail: "Próxima mudança: falha",
  outside: "Mudar um pedido por fora",
};

const OPERATION: Operation = {
  mode: "schedule",
  shifts: ([0, 1, 2, 3, 4, 5, 6] as Weekday[]).map((weekday) => ({
    weekday,
    opensAt: "18:00",
    closesAt: "02:00",
  })),
  timeZone: "America/Sao_Paulo",
  scheduleDays: 7,
};

const icon = navGroups[0].links[0].icon;
const fake = (href: string, label: string, isMain?: boolean) => ({
  href,
  label,
  icon,
  isMain,
});

/** O menu como vai ficar com as telas que vêm, só para ver caber. */
const FULL_MENU: NavGroup[] = [
  {
    label: null,
    links: [fake("#inicio", "Início", true), ...navGroups[0].links],
  },
  {
    label: "Cardápio",
    links: [
      fake("#produtos", "Produtos", true),
      fake("#categorias", "Categorias"),
      fake("#promocoes", "Promoções"),
    ],
  },
  { label: "Restaurante", links: [fake("#clientes", "Clientes")] },
  ...navGroups.slice(1),
];

const delay = () => new Promise((resolve) => setTimeout(resolve, 400));
const logout = async () =>
  window.alert("Isto é só um exemplo: não há sessão para sair.");

export function Example({ brand }: { brand: Brand }) {
  // Os horários saem do relógio do aparelho: nada é montado no servidor.
  const isBrowser = useIsBrowser();
  return isBrowser ? <Panel brand={brand} /> : <OrdersSkeleton />;
}

function Panel({ brand }: { brand: Brand }) {
  const [orders, setOrders] = useState(sampleOrders);
  const [screen, setScreen] = useState<Screen>("orders");
  const [isLive, setIsLive] = useState(true);
  const [isStuck, setIsStuck] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [page, setPage] = useState<"orders" | "pieces" | "finance">("orders");
  const [isFullMenu, setIsFullMenu] = useState(false);
  const [hash, setHash] = useState("");
  const [operation, setOperation] = useState(OPERATION);
  const focusNumber = useRef<number | null>(null);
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

  async function changeMode(mode: OperationMode) {
    await delay();
    const forced = outcome.current;
    outcome.current = "ok";
    if (forced !== "ok") {
      return { ok: false as const, error: "Sem conexão (exemplo)" };
    }
    setOperation((current) => ({ ...current, mode }));
    return { ok: true as const, data: mode };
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
      online: () => {
        setIsLive(true);
        setIsStuck(false);
        setIsExpired(false);
      },
      stuck: () => setIsStuck(true),
      expire: () => setIsExpired(true),
      menu: () => setIsFullMenu((full) => !full),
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

  /** O que o painel faz com o "Ver pedido" de outra tela. */
  function openOrder({ number }: AdminOrder) {
    leaveGuard.ask(() => {
      focusNumber.current = number;
      setPage("orders");
      setScreen("orders");
      window.history.pushState(null, "", `?pedido=${number}`);
    });
  }

  function takeFocus(number: number) {
    const isAsked = focusNumber.current === number;
    if (isAsked) focusNumber.current = null;
    return isAsked;
  }

  const hasList = screen === "orders" && !isExpired;
  const current = hash || (page === "orders" ? "/admin/pedidos" : "");

  return (
    <div style={{ "--shell-height": "calc(100dvh - 3rem)" } as object}>
      <div className="flex h-12 items-center justify-between gap-2 border-b border-input bg-accent px-3 text-sm text-accent-foreground">
        <select
          aria-label="Tela do exemplo"
          value={page}
          onChange={(event) => {
            const next = event.target.value as typeof page;
            leaveGuard.ask(() => {
              setPage(next);
              setHash("");
            });
          }}
          className="h-11 min-w-0 rounded-md border border-input bg-card px-2 font-semibold text-foreground"
        >
          <option value="orders">Pedidos</option>
          <option value="finance">Financeiro</option>
          <option value="pieces">Peças</option>
        </select>
        <select
          aria-label="Controles do exemplo"
          value=""
          onChange={(event) => run(event.target.value)}
          className="h-11 min-w-0 rounded-md border border-input bg-card px-2 text-foreground"
        >
          <option value="">Simular…</option>
          {Object.entries(CONTROLS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <OrdersSource
        orders={hasList ? orders : null}
        timeZone="America/Sao_Paulo"
        isLive={isLive}
        isStuck={isStuck}
        isExpired={isExpired}
        signOut={logout}
        openOrder={openOrder}
        takeFocus={takeFocus}
        changeStatus={changeStatus}
        changePayment={changePayment}
        operation={operation}
        changeMode={changeMode}
      >
        {/* Os links de mentira do menu cheio só marcam onde se está. */}
        <div
          onClick={(event) => {
            const href = (event.target as Element)
              .closest("a")
              ?.getAttribute("href");
            if (href?.startsWith("#") && href !== "#conteudo") setHash(href);
          }}
        >
          <AdminShell
            brand={brand}
            email="dona.exemplo@restaurante.exemplo"
            current={current}
            links={isFullMenu ? FULL_MENU : undefined}
          >
            {page === "pieces" ? (
              <Pieces />
            ) : page === "finance" ? (
              <FinanceExample />
            ) : (
              <AdminPage title="Pedidos" showsAlerts={false}>
                {screen === "loading" || isExpired ? (
                  <OrdersSkeleton />
                ) : screen === "error" ? (
                  <OrdersError onRetry={() => setScreen("orders")} />
                ) : (
                  <OrdersScreen />
                )}
              </AdminPage>
            )}
          </AdminShell>
        </div>
      </OrdersSource>
    </div>
  );
}
