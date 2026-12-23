import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { placeOrder } from "@/app/(store)/checkout/actions";
import { refreshCatalog } from "@/hooks/use-catalog";
import { cartStore } from "@/lib/cart/browser-cart";
import { removeOrdered } from "@/lib/cart/cart";
import { describeAnswer, type AnswerText } from "@/lib/checkout/answer-text";
import { createAttempt } from "@/lib/checkout/attempt";
import { findOrdered } from "@/lib/checkout/find-ordered";
import { markRepeated } from "@/lib/orders/repeated-order";
import type { Cart, CartLine } from "@/types/cart";
import type {
  CheckoutDetails,
  CheckoutForm,
  PlaceOrderResult,
} from "@/types/checkout";
import type { Cents, PublicOrderItem } from "@/types/order";

const KEY = "pedido";
const FIND_TIMEOUT_MS = 10_000;

const attempt = createAttempt({
  read: () => localStorage.getItem(KEY),
  write: (value) => localStorage.setItem(KEY, value),
  remove: () => localStorage.removeItem(KEY),
});

/** O que a tela mostrava quando a pessoa mandou. */
export type Shown = {
  /** O total junto do botão. */
  totalCents: Cents;
  receiving: CheckoutForm["receiving"];
  zoneId: string | null;
  /** Havia horário para marcar. */
  canSchedule: boolean;
};

/** O total mudou: vale enquanto o carrinho, a forma de receber e a região forem os mesmos. */
type Confirmation = Shown & { items: Cart; message: string };

export function usePlaceOrder({
  acceptsOrders,
  acceptsPickup,
}: {
  acceptsOrders: boolean;
  acceptsPickup: boolean;
}) {
  const router = useRouter();
  const [isSending, setSending] = useState(false);
  /** O pedido foi gravado e a página dele está chegando. */
  const [isSent, setSent] = useState(false);
  const [answer, setAnswer] = useState<AnswerText | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  // O estado demora um desenho: o segundo clique chegaria antes.
  const isBusy = useRef(false);
  const isShown = useRef(false);

  useEffect(() => {
    if (acceptsOrders) attempt.getKey();
  }, [acceptsOrders]);

  // O Next esconde a página em vez de desmontar: quem volta não vê a espera nem o aviso velho.
  useLayoutEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
      setSent(false);
      setAnswer(null);
    };
  }, []);

  /** Gravado, agora ou num envio anterior: tira do carrinho e leva à página dele. */
  function finish(key: string, token: string, ordered: Cart) {
    if (isShown.current) {
      setSent(true);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    if (attempt.close(key)) {
      cartStore.sync();
      cartStore.update((cart) => removeOrdered(cart, ordered));
    }
    // Quem já saiu do checkout não perde a página em que está.
    router[isShown.current ? "replace" : "push"](`/pedido/${token}`);
  }

  /** Já existia: o que virou pedido foi um envio anterior, talvez com outro carrinho. */
  function finishRepeated(
    key: string,
    { token, items = [] }: { token: string; items?: PublicOrderItem[] },
    lines: CartLine[],
  ) {
    markRepeated(token);
    finish(key, token, findOrdered(lines, items));
  }

  /**
   * Um envio ficou sem resposta: procura o pedido dele sem esperar outro envio, que a loja
   * fechada não deixaria fazer.
   */
  async function findSent(lines: CartLine[]) {
    const key = acceptsOrders ? attempt.sentKey() : null;
    if (!key || isBusy.current) return;
    try {
      const response = await fetch("/checkout/enviado", {
        method: "POST",
        body: JSON.stringify({ key }),
        signal: AbortSignal.timeout(FIND_TIMEOUT_MS),
      });
      if (!response.ok) return;
      const found = await response.json();
      // Um envio em andamento, ou outra aba, já cuida deste pedido.
      if (isBusy.current || !isShown.current || attempt.sentKey() !== key) return;
      finishRepeated(key, found, lines);
    } catch {
      // Sem resposta, fica como estava: a próxima abertura procura de novo.
    }
  }

  async function send(
    details: CheckoutDetails,
    lines: CartLine[],
    shown: Shown,
  ) {
    if (isBusy.current) return;
    if (cartStore.sync()) {
      setAnswer({
        message:
          "O carrinho mudou em outra aba. Confira o pedido e finalize de novo.",
      });
      return;
    }
    isBusy.current = true;
    setSending(true);
    setAnswer(null);

    // O carrinho deste envio: outra aba pode mudá-lo antes da resposta.
    const items = cartStore.get();
    const sent = lines.map(({ item }) => item);
    const key = attempt.keyToSend(details.scheduledFor);
    // Sem rede, ou a loja publicada de novo com a página aberta, fica sem resposta.
    const result: PlaceOrderResult = await placeOrder({
      key,
      seenTotalCents: shown.totalCents,
      details,
      items: sent,
    }).catch(() => ({ result: "unavailable" }));
    isBusy.current = false;
    setSending(false);

    if ("token" in result) {
      if (result.result === "existing") finishRepeated(key, result, lines);
      else finish(key, result.token, sent);
      return;
    }

    if (
      result.result === "total_changed" ||
      (result.result === "refused" &&
        ["items", "below_minimum", "change"].includes(result.reason))
    ) {
      void refreshCatalog(cartStore.get());
    }
    if (!isShown.current) return;

    const text = describeAnswer(result, {
      lines,
      acceptsPickup,
      seenCents: shown.totalCents,
      canSchedule: details.scheduledFor === null && shown.canSchedule,
    });
    if (result.result === "total_changed") {
      setConfirmation({
        ...shown,
        totalCents: result.totalCents,
        items,
        message: text.message,
      });
    } else {
      setAnswer(text);
      // Sem resposta certa, o total a confirmar continua o mesmo.
      if (result.result === "refused") setConfirmation(null);
    }
  }

  const clearAnswer = useCallback(() => setAnswer(null), []);

  return { send, findSent, isSending, isSent, answer, clearAnswer, confirmation };
}

export type PlaceOrder = ReturnType<typeof usePlaceOrder>;
