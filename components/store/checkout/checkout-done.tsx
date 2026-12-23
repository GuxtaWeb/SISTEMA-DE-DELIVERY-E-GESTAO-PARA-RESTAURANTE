import Link from "next/link";
import type { ReactNode } from "react";
import { PaperEdge } from "@/components/store/paper-edge";
import { SceneTitle } from "@/components/store/scene-title";
import { Stage } from "@/components/store/stage";
import { Button, buttonVariants } from "@/components/ui/button";
import { useMinute } from "@/hooks/use-store-status";
import { quoteDelivery } from "@/lib/calculations/delivery";
import { formatBRL } from "@/lib/calculations/money";
import { toSlot } from "@/lib/calculations/store-hours";
import { priceCart } from "@/lib/cart/cart-lines";
import { describeSlot } from "@/lib/restaurant/hours-text";
import { scenes } from "@/lib/scenes/scenes";
import type { CartLine } from "@/types/cart";
import type { CheckoutDetails } from "@/types/checkout";
import type { Restaurant } from "@/types/restaurant";
import { OrderSummary } from "./order-summary";

type Props = {
  restaurant: Restaurant;
  lines: CartLine[];
  details: CheckoutDetails;
  header: ReactNode;
  onChange: () => void;
};

/** O fim do caminho na loja sem banco: não há onde gravar, e nada é enviado. */
export function CheckoutDone({
  restaurant,
  lines,
  details,
  header,
  onChange,
}: Props) {
  const { name, address, payment, changeForCents, scheduledFor } = details;
  const { timeZone } = restaurant.operation;
  const now = useMinute();
  const scheduleText =
    now && scheduledFor
      ? describeSlot(
          toSlot(new Date(scheduledFor), timeZone),
          toSlot(now, timeZone).day,
        )
      : undefined;
  const quote = address && quoteDelivery(restaurant.delivery, address);
  const served = quote?.status === "served" ? quote : null;
  const totals = priceCart(lines, served?.feeCents ?? 0);

  return (
    <>
      <Stage
        layers={[{ key: "brasa", palette: scenes.brasa.palette }]}
        header={header}
        className="h-[min(44rem,84svh)] min-h-128"
      >
        <SceneTitle lines={["Pedido", "conferido"]} />
        <p className="mb-6 max-w-[36ch] text-base/snug text-balance text-scene-muted sm:max-w-[52ch] sm:text-lg/snug">
          A loja ainda não recebe pedidos: nada foi enviado nem cobrado. Seu
          carrinho continua guardado.
        </p>
        <div className="grid gap-2 sm:flex">
          <Link
            href="/cardapio"
            className={buttonVariants({ variant: "scene", size: "lg" })}
          >
            Voltar ao cardápio
          </Link>
          <Button variant="sceneOutline" size="lg" onClick={onChange}>
            Mudar o pedido
          </Button>
        </div>
      </Stage>
      <PaperEdge side="top" className="text-background" />
      <section
        aria-label="Como o pedido ficou"
        className="mx-auto max-w-lg px-5 pt-8 pb-16 sm:px-8 sm:pb-24"
      >
        <OrderSummary
          lines={lines}
          totals={totals}
          name={name}
          address={address}
          isServed={served !== null}
          etaMinutes={
            address ? (served?.etaMinutes ?? null) : restaurant.pickupMinutes
          }
          scheduleText={scheduleText}
          payment={payment}
          changeForCents={changeForCents}
        />
        <p className="mt-6 flex items-baseline justify-between border-t-2 border-foreground pt-4">
          Total
          <span className="font-display text-2xl/tight tabular-nums">
            {formatBRL(totals.totalCents)}
          </span>
        </p>
      </section>
    </>
  );
}
