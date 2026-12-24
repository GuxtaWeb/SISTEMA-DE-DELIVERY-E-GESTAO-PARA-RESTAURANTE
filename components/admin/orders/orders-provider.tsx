"use client";

import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
  usePathname,
  useRouter,
} from "next/navigation";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  changeOrderPayment,
  changeOrderStatus,
} from "@/app/admin/(painel)/pedidos/actions";
import { setModeAction } from "@/app/admin/(painel)/configuracoes/actions";
import { leaveGuard } from "@/components/admin/leave-guard";
import { attempt as trySave } from "@/components/admin/settings/attempt";
import { readSeenUpTo, saveSeenUpTo } from "@/lib/orders/arrivals";
import { confirmChange } from "@/lib/orders/confirm-change";
import { createFeed, SessionLostError } from "@/lib/orders/feed";
import { loadOrders } from "@/lib/orders/load";
import { unsavedStore } from "@/lib/orders/unsaved";
import { listen } from "@/lib/supabase/browser";
import { goToLogin, markPanel } from "@/lib/utils/panel-exit";
import { getRealtimeToken } from "@/services/realtime-token";
import type { AdminOrder, OrderChange, PanelOrders } from "@/types/order";
import type { Operation, OperationMode } from "@/types/restaurant";
import { OrdersSource } from "./orders-source";

const ORDERS_PATH = "/admin/pedidos";

type Feed = {
  data: PanelOrders | null;
  /** Indo para a entrada: nada do painel aparece. */
  isLost: boolean;
  /** A primeira leitura feita no servidor, se ainda não houver outra. */
  seed: (first: PanelOrders) => void;
  refresh: () => void;
};

const FeedContext = createContext<Feed | null>(null);

export function useFeed(): Feed {
  const value = use(FeedContext);
  if (!value) throw new Error("Falta o OrdersProvider em volta.");
  return value;
}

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

const screenAddress = () => ({
  pathname: window.location.pathname,
  search: window.location.search,
});

/**
 * A escuta dos pedidos, uma só por aba: mora no layout e não se desmonta ao
 * trocar de tela.
 */
export function OrdersProvider({
  logout,
  operation: initialOperation = null,
  children,
}: {
  logout: () => Promise<void>;
  /** A situação da loja quando o layout foi desenhado. */
  operation?: Operation | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<PanelOrders | null>(null);
  // Fora de `data`: o botão vale antes da primeira leitura e depois de sair.
  const [operation, setOperation] = useState(initialOperation);
  const [fromLayout, setFromLayout] = useState(initialOperation);
  // O layout redesenhado (depois de salvar os horários) traz o mais novo.
  if (fromLayout !== initialOperation) {
    setFromLayout(initialOperation);
    if (initialOperation) setOperation(initialOperation);
  }
  /** Null é hoje, que muda à meia-noite. */
  const [picked, setPicked] = useState<string | null>(null);
  const [isLive, setIsLive] = useState(true);
  const [isStuck, setIsStuck] = useState(false);
  const [isLost, setIsLost] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  /** Muda para começar a escuta de novo. */
  const [attempt, setAttempt] = useState(0);
  // Lido antes de a lista desta visita ser gravada por cima.
  const [seenUpTo] = useState(readSeenUpTo);
  const pickedRef = useRef<string | null>(null);
  const feedRef = useRef<ReturnType<typeof createFeed<PanelOrders>>>(null);
  const lostRef = useRef(false);
  const focusRef = useRef<number | null>(null);

  /**
   * Sessão ou papel perdido. Navegação inteira: a troca do Next deixaria os
   * pedidos na memória da página, e o "voltar" os mostraria. Com algo digitado
   * e não salvo, os pedidos saem da memória e a tela fica.
   */
  const leave = useCallback((isSigningOut = false) => {
    lostRef.current = true;
    feedRef.current?.stop();
    setData(null);
    if (!isSigningOut && leaveGuard.isDirty()) {
      setIsExpired(true);
      return;
    }
    setIsLost(true);
    goToLogin();
  }, []);

  // A perda descoberta por uma navegação não passa por `leave`: a entrada
  // confere esta marca.
  useEffect(markPanel, []);

  useEffect(() => {
    if (lostRef.current) return;

    async function getToken() {
      try {
        // A ação desviada faria o Next ir à entrada sozinho, por cima do que
        // não foi salvo. Com algo digitado, pergunta antes pela rota.
        if (leaveGuard.isDirty()) {
          await loadOrders(null, screenAddress(), AbortSignal.timeout(10_000));
        }
        return await getRealtimeToken();
      } catch (error) {
        // O resto é passageiro: `listen` tenta de novo.
        if (error instanceof SessionLostError || isRedirect(error)) leave();
        throw error;
      }
    }

    const feed = createFeed<PanelOrders>({
      load: (signal) =>
        loadOrders(pickedRef.current, screenAddress(), signal),
      subscribe: (onChange, onConnection) =>
        listen({ topic: "painel", getToken, onChange, onConnection }),
      onData: (next) => {
        setData(next);
        setOperation(next.operation);
        setIsExpired(false);
      },
      onLive: setIsLive,
      onStuck: setIsStuck,
      onLost: () => leave(),
    });
    feedRef.current = feed;
    return feed.stop;
  }, [leave, attempt]);

  // Quem entrou de novo em outra aba (ou janela): ao voltar, a escuta tenta.
  useEffect(() => {
    if (!isExpired) return;
    const retry = () => {
      if (document.visibilityState !== "visible") return;
      lostRef.current = false;
      setAttempt((count) => count + 1);
    };
    document.addEventListener("visibilitychange", retry);
    // Com as duas janelas lado a lado, a aba nunca deixa de estar visível.
    window.addEventListener("focus", retry);
    return () => {
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("focus", retry);
    };
  }, [isExpired]);

  useEffect(() => {
    if (data) saveSeenUpTo(data.orders);
  }, [data]);

  // Ao chegar em Pedidos, a lista é relida, já com o pedido do endereço.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (pathname === ORDERS_PATH) void feedRef.current?.refresh();
  }, [pathname]);

  // O que estava sendo lido quando o layout mudou pode trazer o anterior.
  const previousLayout = useRef(initialOperation);
  useEffect(() => {
    if (previousLayout.current === initialOperation) return;
    previousLayout.current = initialOperation;
    void feedRef.current?.renew();
  }, [initialOperation]);

  const seed = useCallback((first: PanelOrders) => {
    if (lostRef.current) return;
    setData((current) => current ?? first);
    setOperation((current) => current ?? first.operation);
  }, []);
  const refresh = useCallback(() => void feedRef.current?.refresh(), []);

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

  async function changeMode(mode: OperationMode) {
    const result = await trySave(() => setModeAction(mode));
    if (result.ok) {
      setOperation((current) => current && { ...current, mode: result.data });
      // Descarta a leitura que começou antes: ela traria o estado antigo.
      void feedRef.current?.renew();
    }
    return result;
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
      leave(true);
    }
  }

  const selectedDay = picked ?? data?.today;
  const isDayMissing = data?.day !== selectedDay;

  return (
    <FeedContext value={{ data, isLost, seed, refresh }}>
      <OrdersSource
        orders={data?.orders ?? null}
        timeZone={data?.timeZone ?? ""}
        isLive={isLive}
        isStuck={isStuck}
        seenUpTo={seenUpTo}
        unsaved={unsavedStore}
        day={
          data
            ? {
                selected: selectedDay!,
                today: data.today,
                isLoading: isDayMissing && !isStuck,
                hasFailed: isDayMissing && isStuck,
                onChange: (next) => pickDay(next),
                onRetry: () => void feedRef.current?.refresh(),
              }
            : undefined
        }
        isExpired={isExpired}
        signOut={signOut}
        operation={operation}
        changeMode={changeMode}
        openOrder={({ number }) => {
          focusRef.current = number;
          leaveGuard.ask(() =>
            router.push(`${ORDERS_PATH}?pedido=${number}`),
          );
        }}
        takeFocus={(number) => {
          const isAsked = focusRef.current === number;
          if (isAsked) focusRef.current = null;
          return isAsked;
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
      >
        {children}
      </OrdersSource>
    </FeedContext>
  );
}
