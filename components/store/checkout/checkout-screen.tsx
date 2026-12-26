"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { CartNotice } from "@/components/store/cart/cart-notice";
import { MissingItemsNotice } from "@/components/store/cart/missing-items-notice";
import { OrderSkeleton } from "@/components/store/order/order-skeleton";
import { useCart, useCartLines } from "@/hooks/use-cart";
import { hasDelivery, normalizeCep } from "@/lib/calculations/delivery";
import { savedCep } from "@/lib/cart/browser-cart";
import { priceCart } from "@/lib/cart/cart-lines";
import { announce } from "@/lib/utils/announce";
import { maskCep } from "@/lib/utils/masks";
import { checkoutSchema, emptyCheckout } from "@/lib/validations/checkout";
import type { Cart } from "@/types/cart";
import type { CheckoutDetails, CheckoutForm } from "@/types/checkout";
import type { Restaurant } from "@/types/restaurant";
import { CheckoutDone } from "./checkout-done";
import { CheckoutFormView } from "./checkout-form-view";
import { CheckoutSkeleton } from "./checkout-skeleton";
import { NoReceiving } from "./no-receiving";
import { usePlaceOrder } from "./use-place-order";

type Props = {
  restaurant: Restaurant;
  /** Com banco, o pedido é enviado; sem, só conferido. */
  acceptsOrders: boolean;
  header: ReactNode;
};

/** Do carrinho ao pedido conferido. O que foi digitado vive aqui em cima. */
export function CheckoutScreen({ restaurant, acceptsOrders, header }: Props) {
  const cart = useCartLines();
  const items = useCart();
  const { acceptsPickup } = restaurant;
  const canDeliver = hasDelivery(restaurant.delivery);
  // Vale só para o carrinho conferido: outra aba pode mudá-lo.
  const [done, setDone] = useState<{
    details: CheckoutDetails;
    items: Cart | null;
  } | null>(null);
  const form = useForm<CheckoutForm, unknown, CheckoutDetails>({
    // Erro só depois de sair do campo; corrigindo, ele some na hora.
    mode: "onTouched",
    // O foco no primeiro erro é o da ordem da tela, e quem faz é o formulário.
    shouldFocusError: false,
    defaultValues: {
      ...emptyCheckout,
      receiving: acceptsPickup && !canDeliver ? "pickup" : "delivery",
    },
    resolver: zodResolver(
      checkoutSchema({
        ...restaurant,
        productsCents: priceCart(cart.lines ?? [], 0).totalCents,
      }),
    ),
  });

  const placing = usePlaceOrder({
    acceptsOrders,
    acceptsPickup,
  });

  // O CEP já informado no carrinho, sem passar por cima de um pela metade.
  const { getValues, setValue, setError } = form;
  useEffect(() => {
    const saved = savedCep.get();
    const typed = getValues("cep");
    if (saved && (typed === "" || normalizeCep(typed))) {
      setValue("cep", maskCep(saved));
    }
  }, [getValues, setValue]);

  // As Configurações podem mudar com a tela aberta: o que saiu não fica marcado.
  useEffect(() => {
    if (canDeliver === acceptsPickup) return;
    const only = canDeliver ? "delivery" : "pickup";
    if (getValues("receiving") === only) return;
    setValue("receiving", only);
    setError("receiving", {
      message: canDeliver
        ? "A retirada não está mais disponível."
        : "A entrega não está mais disponível.",
    });
  }, [canDeliver, acceptsPickup, getValues, setValue, setError]);

  // O Next guarda a página como estava: quem volta encontra o formulário.
  useLayoutEffect(() => () => setDone(null), []);

  function finish(ready: CheckoutDetails) {
    setDone({ details: ready, items });
    window.scrollTo({ top: 0, behavior: "instant" });
    announce("Pedido conferido. A loja ainda não recebe pedidos.");
  }

  // O carrinho já esvaziou: sem isto, apareceria "vazio" antes da página do pedido.
  if (placing.isSent) {
    return (
      <main>
        <OrderSkeleton header={header} />
      </main>
    );
  }

  if (cart.status === "ready" && done && done.items === items) {
    return (
      <main>
        <CheckoutDone
          restaurant={restaurant}
          lines={cart.lines}
          details={done.details}
          header={header}
          onChange={() => setDone(null)}
        />
      </main>
    );
  }

  return (
    <>
      {header}
      {/* Com esta altura, o rodapé não aparece para depois ser empurrado. */}
      <main className="section min-h-svh lg:pb-24">
        <h1 className="pt-6 pb-6 font-display text-[clamp(2rem,8vw,3.25rem)]/[1.05] tracking-[-0.012em] lg:pt-10 lg:pb-8">
          Fechar pedido
        </h1>
        <MissingItemsNotice />
        {!canDeliver && !acceptsPickup && cart.status !== "empty" ? (
          <NoReceiving
            phone={restaurant.phone}
            lines={cart.lines}
            findSent={placing.findSent}
          />
        ) : cart.status === "ready" ? (
          <FormProvider {...form}>
            <CheckoutFormView
              restaurant={restaurant}
              lines={cart.lines}
              placing={placing}
              onReady={(details, shown) => {
                if (!acceptsOrders) return finish(details);
                void placing.send(details, cart.lines, shown);
              }}
            />
          </FormProvider>
        ) : cart.status === "loading" ? (
          <CheckoutSkeleton restaurant={restaurant} />
        ) : (
          <div className="grid min-h-[60svh] grid-cols-[minmax(0,1fr)] pb-16">
            <CartNotice status={cart.status} retry={cart.retry} />
          </div>
        )}
      </main>
    </>
  );
}
