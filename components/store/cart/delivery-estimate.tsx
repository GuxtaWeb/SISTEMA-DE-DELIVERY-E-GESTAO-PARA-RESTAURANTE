"use client";

import { useId, useState, type FormEvent } from "react";
import { LeaderLine } from "@/components/store/leader-line";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCartTotals } from "@/hooks/use-cart-totals";
import { formatBRL } from "@/lib/calculations/money";
import { quoteDelivery } from "@/lib/calculations/delivery";
import { saveCep } from "@/lib/cart/browser-cart";
import { describeRefusal } from "@/lib/restaurant/quote-text";
import { applyMask } from "@/lib/utils/apply-mask";
import { maskCep } from "@/lib/utils/masks";
import type { Fulfillment } from "@/types/restaurant";

type Props = {
  served: ReturnType<typeof useCartTotals>["served"];
  fulfillment: Fulfillment;
};

/** Taxa de entrega pelo CEP, sem precisar chegar ao checkout para saber. */
export function DeliveryEstimate({ served, fulfillment }: Props) {
  const { delivery, acceptsPickup } = fulfillment;
  const [isAsking, setIsAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [refusal, setRefusal] = useState("");
  const id = useId();

  function calculate(event: FormEvent) {
    event.preventDefault();
    const quote = quoteDelivery(delivery, { cep: typed, neighborhood: "" });
    // Mesmo recusado, é o CEP da pessoa: o checkout parte dele.
    if (quote.status !== "invalid_cep") saveCep(typed);
    if (quote.status === "served") {
      setIsAsking(false);
      setRefusal("");
      return;
    }
    setRefusal(
      describeRefusal(quote.status, { acceptsPickup, hasNeighborhood: false }),
    );
  }

  return (
    <>
      <LeaderLine
        label={<span>Entrega</span>}
        value={
          served ? (
            served.feeCents === 0 ? (
              "Grátis"
            ) : (
              formatBRL(served.feeCents)
            )
          ) : (
            <span className="text-muted-foreground">depende do CEP</span>
          )
        }
      />
      {isAsking ? (
        <form onSubmit={calculate} noValidate className="mt-1 mb-2">
          <label htmlFor={id} className="text-sm font-semibold">
            CEP da entrega
          </label>
          <div className="mt-1 flex gap-2 max-[19rem]:flex-wrap">
            <Input
              id={id}
              autoFocus
              value={typed}
              onChange={({ target }) => {
                applyMask(target, maskCep);
                setTyped(target.value);
              }}
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="00000-000"
              aria-invalid={refusal !== ""}
              aria-describedby={`${id}-aviso`}
              className="tabular-nums"
            />
            <Button type="submit" variant="secondary" size="lg">
              Calcular
            </Button>
          </div>
          <p
            id={`${id}-aviso`}
            role="status"
            className="mt-1 text-sm text-destructive empty:hidden"
          >
            {refusal}
          </p>
        </form>
      ) : (
        <p className="-mt-1 flex items-center justify-between text-sm text-muted-foreground max-[19rem]:flex-wrap">
          {served
            ? `${served.zoneName}${served.etaMinutes ? `, cerca de ${served.etaMinutes} min` : ""}`
            : acceptsPickup
              ? "Sem taxa para retirar no balcão"
              : "Veja a taxa para o seu CEP"}
          <button
            type="button"
            onClick={() => setIsAsking(true)}
            className="-mr-3 inline-flex h-12 cursor-pointer items-center rounded-full px-3 font-semibold text-foreground underline decoration-current/35 underline-offset-4 hover:decoration-current"
          >
            {served ? "Trocar o CEP" : "Calcular"}
          </button>
        </p>
      )}
    </>
  );
}
