"use client";

import { useState, useSyncExternalStore } from "react";
import { StoreHeader } from "@/components/store/header/store-header";
import {
  OrderScreen,
  UpdatingNotice,
} from "@/components/store/order/order-screen";
import { OrderSkeleton } from "@/components/store/order/order-skeleton";
import { Button } from "@/components/ui/button";
import { advance, CASES, confirmPayment, type CaseKey } from "./data";

const noSubscribe = () => () => {};

export function Example() {
  // Os horários e o `?caso=` saem do aparelho: nada é montado no servidor.
  const isBrowser = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );

  return (
    <main>
      {isBrowser ? <Order /> : <OrderSkeleton header={<StoreHeader />} />}
    </main>
  );
}

function initialCase(): CaseKey {
  const asked = new URLSearchParams(window.location.search).get("caso");
  return asked && Object.hasOwn(CASES, asked) ? (asked as CaseKey) : "entrega";
}

function Order() {
  const [chosen, setChosen] = useState(initialCase);
  const [order, setOrder] = useState(() => CASES[chosen].make());
  const [isUpdating, setIsUpdating] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 bg-accent px-3 py-2 text-accent-foreground">
        <select
          aria-label="Caso do exemplo"
          value={chosen}
          onChange={(event) => {
            const key = event.target.value as CaseKey;
            setChosen(key);
            setOrder(CASES[key].make());
            setNow(Date.now());
          }}
          className="h-12 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-foreground sm:w-auto"
        >
          {Object.entries(CASES).map(([key, { label }]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          size="nav"
          onClick={() => {
            setOrder(advance(order));
            setNow(Date.now());
          }}
        >
          Avançar etapa
        </Button>
        <Button
          variant="outline"
          size="nav"
          onClick={() => setOrder(confirmPayment(order))}
        >
          Confirmar pagamento
        </Button>
        <Button
          variant="outline"
          size="nav"
          aria-pressed={isUpdating}
          onClick={() => setIsUpdating(!isUpdating)}
        >
          Atualizando
        </Button>
      </div>
      {/* Outro caso é outra página: não se anuncia como mudança. */}
      <OrderScreen
        key={chosen}
        order={order}
        phone="(11) 0000-0000"
        timeZone="America/Sao_Paulo"
        now={now}
        header={<StoreHeader />}
        notice={<UpdatingNotice isUpdating={isUpdating} />}
      />
    </>
  );
}
