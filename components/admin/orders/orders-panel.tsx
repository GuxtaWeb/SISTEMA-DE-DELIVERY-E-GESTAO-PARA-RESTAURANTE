"use client";

import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  changeOrderPayment,
  changeOrderStatus,
} from "@/app/admin/(painel)/pedidos/actions";
import { AdminShell } from "@/components/admin/shell/admin-shell";
import { useIsBrowser } from "@/hooks/use-is-browser";
import { readSeenUpTo, saveSeenUpTo } from "@/lib/orders/arrivals";
import { confirmChange } from "@/lib/orders/confirm-change";
import { createFeed } from "@/lib/orders/feed";
import { countPending } from "@/lib/orders/list";
import { loadOrders } from "@/lib/orders/load";
import { unsavedStore } from "@/lib/orders/unsaved";
import { listen } from "@/lib/supabase/browser";
import { getRealtimeToken } from "@/services/realtime-token";
import type { AdminOrder, OrderChange, PanelOrders } from "@/types/order";
import { OrdersScreen } from "./orders-screen";
import { OrdersError, OrdersSkeleton } from "./orders-states";
import { SoundButton } from "./sound-button";

type Props = {
  email: string;
  logout: () => Promise<void>;
  /** Null quando a primeira leitura falhou. */
  initial: PanelOrders | null;
};

/** O desvio que uma ação devolveu: aqui, sempre para a entrada. */
function isRedirect(error: unknown) {
  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
}

/** A promessa de quem está saindo da página. */
const never = () => new Promise<never>(() => {});

export function OrdersPanel({ email, logout, initial }: Props) {
  const isBrowser = useIsBrowser();
  const [data, setData] = useState(initial);
  /** Null é hoje, que muda à meia-noite. */
  const [picked, setPicked] = useState<string | null>(null);
  const [isLive, setIsLive] = useState(true);
  const [isStuck, setIsStuck] = useState(false);
  const [isLost, setIsLost] = useState(false);
  // Lido antes de a lista desta visita ser gravada por cima.
  const [seenUpTo] = useState(readSeenUpTo);
  const pickedRef = useRef<string | null>(null);
  const feedRef = useRef<ReturnType<typeof createFeed<PanelOrders>>>(null);
  const lostRef = useRef(false);

  /**
   * Sessão ou papel perdido. Navegação inteira: a troca do Next deixaria os
   * pedidos na memória da página, e o "voltar" os mostraria.
   */
  const leave = useCallback(() => {
    lostRef.current = true;
    feedRef.current?.stop();
    setIsLost(true);
    setData(null);
    // Se o navegador trouxer esta página de volta, ela começa de novo.
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) window.location.reload();
    });
    window.location.replace("/admin/login");
  }, []);

  useEffect(() => {
    if (lostRef.current) return;

    async function getToken() {
      try {
        return await getRealtimeToken();
      } catch (error) {
        // O resto é passageiro: `listen` tenta de novo.
        if (isRedirect(error)) leave();
        throw error;
      }
    }

    const feed = createFeed<PanelOrders>({
      load: (signal) =>
        loadOrders(pickedRef.current, window.location.search, signal),
      subscribe: (onChange, onConnection) =>
        listen({ topic: "painel", getToken, onChange, onConnection }),
      onData: setData,
      onLive: setIsLive,
      onStuck: setIsStuck,
      onLost: leave,
    });
    feedRef.current = feed;
    return feed.stop;
  }, [leave]);

  useEffect(() => {
    if (data) saveSeenUpTo(data.orders);
  }, [data]);

  async function change<Field extends "status" | "paymentStatus">(
    { id }: AdminOrder,
    field: Field,
    to: AdminOrder[Field],
    send: () => Promise<OrderChange<AdminOrder[Field]>>,
  ) {
    try {
      const answer = await confirmChange<AdminOrder[Field]>({
        to,
        send: () =>
          send().catch((error) => {
            // Aqui, e não no fim: o desvio pode chegar depois do prazo.
            if (isRedirect(error)) leave();
            throw error;
          }),
        isFinal: (error) =>
          isRedirect(error) || unstable_isUnrecognizedActionError(error),
        reread: async () => {
          const fresh = await feedRef.current?.renew();
          return fresh?.orders.find((each) => each.id === id)?.[field] ?? null;
        },
      });
      // Na hora, sem esperar a releitura: também quando a mudança foi recusada.
      setData(
        (current) =>
          current && {
            ...current,
            orders: current.orders.map((order) =>
              order.id === id ? { ...order, [field]: answer.status } : order,
            ),
          },
      );
      void feedRef.current?.renew();
      return answer;
    } catch (error) {
      // Publicação nova: a ação desta página não existe mais no servidor.
      if (unstable_isUnrecognizedActionError(error)) window.location.reload();
      else if (!isRedirect(error)) throw error;
      // Sem resposta, a intenção continua guardada para o aviso depois.
      return never();
    }
  }

  function pickDay(day: string) {
    const next = data && day < data.today ? day : null;
    pickedRef.current = next;
    setPicked(next);
    void feedRef.current?.renew();
  }

  /** Sair também precisa apagar os pedidos da memória. */
  async function signOut() {
    try {
      await logout();
    } catch (error) {
      if (!isRedirect(error)) throw error;
      leave();
    }
  }

  function screen() {
    if (!isBrowser || isLost) return <OrdersSkeleton />;
    if (!data) {
      return <OrdersError onRetry={() => void feedRef.current?.refresh()} />;
    }

    const selected = picked ?? data.today;
    const isMissing = data.day !== selected;
    return (
      <OrdersScreen
        orders={data.orders}
        timeZone={data.timeZone}
        isLive={isLive}
        isStuck={isStuck}
        seenUpTo={seenUpTo}
        unsaved={unsavedStore}
        day={{
          selected,
          today: data.today,
          isLoading: isMissing && !isStuck,
          hasFailed: isMissing && isStuck,
          onChange: pickDay,
          onRetry: () => void feedRef.current?.refresh(),
        }}
        changeStatus={(order, to) =>
          change(order, "status", to, () =>
            changeOrderStatus(order.id, order.status, to),
          )
        }
        changePayment={(order, to) =>
          change(order, "paymentStatus", to, () =>
            changeOrderPayment(order.id, to),
          )
        }
      />
    );
  }

  return (
    <AdminShell
      email={email}
      logout={signOut}
      current="/admin/pedidos"
      pendingCount={data ? countPending(data.orders) : 0}
      title="Pedidos"
      tools={<SoundButton />}
    >
      {screen()}
    </AdminShell>
  );
}
