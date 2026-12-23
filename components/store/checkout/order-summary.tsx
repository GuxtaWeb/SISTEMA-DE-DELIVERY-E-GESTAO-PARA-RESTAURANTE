import type { ReactNode } from "react";
import { LeaderLine } from "@/components/store/leader-line";
import { TotalsList } from "@/components/store/totals-list";
import { formatBRL } from "@/lib/calculations/money";
import { describeOptions } from "@/lib/cart/cart-lines";
import { describeAddress } from "@/lib/checkout/address-text";
import type { CartLine } from "@/types/cart";
import type { Address } from "@/types/checkout";
import type { Cents, OrderTotals } from "@/types/order";
import type { PaymentMethod } from "@/types/restaurant";
import { paymentNames } from "./payment-step";

type Props = {
  lines: CartLine[];
  totals: OrderTotals;
  name: string;
  /** Null quando é para retirar no balcão. */
  address: Address | null;
  /** Já se sabe quanto custa entregar aí. */
  isServed: boolean;
  etaMinutes: number | null;
  payment: PaymentMethod | "";
  changeForCents: Cents | null;
};

/** A comanda: tudo o que a cozinha e o entregador vão ler. */
export function OrderSummary({
  lines,
  totals,
  name,
  address,
  isServed,
  etaMinutes,
  payment,
  changeForCents,
}: Props) {
  const customer = name.trim();
  const place = address && describeAddress(address);

  return (
    <div className="space-y-5">
      <ul className="space-y-3">
        {lines.map(({ key, item, product, options, problem, totals }) => (
          <li key={key}>
            <LeaderLine
              label={
                <span className="font-semibold">
                  {item.quantity} × {product.name}
                </span>
              }
              value={problem ? "Conferir" : formatBRL(totals.totalCents)}
            />
            {options.length > 0 && <Detail>{describeOptions(options)}</Detail>}
            {item.note && <Detail>“{item.note}”</Detail>}
          </li>
        ))}
      </ul>
      <div className="border-t border-dashed border-foreground/30 pt-5">
        <TotalsList totals={totals}>
          <LeaderLine
            label={<span>{address ? "Entrega" : "Retirada"}</span>}
            value={
              !address || (isServed && totals.deliveryFeeCents === 0) ? (
                "Sem taxa"
              ) : isServed ? (
                formatBRL(totals.deliveryFeeCents)
              ) : (
                <span className="text-muted-foreground">
                  depende do endereço
                </span>
              )
            }
          />
        </TotalsList>
      </div>
      <div className="grid gap-4 border-t border-dashed border-foreground/30 pt-5 sm:grid-cols-2 lg:grid-cols-1">
        <Fact
          title={
            address
              ? `Entregar${customer && ` para ${customer}`}`
              : `Retirar no balcão${customer && `, por ${customer}`}`
          }
        >
          {place?.map((text) => <Detail key={text}>{text}</Detail>)}
          {place?.length === 0 && <Detail>Falta o endereço.</Detail>}
          {etaMinutes !== null && <Detail>Cerca de {etaMinutes} min</Detail>}
        </Fact>
        <Fact title="Pagamento">
          <Detail>
            {payment === "" ? "Falta escolher." : paymentNames[payment]}
            {changeForCents !== null &&
              `, troco para ${formatBRL(changeForCents)}`}
          </Detail>
          {changeForCents !== null && (
            <Detail>
              {formatBRL(changeForCents - totals.totalCents)} de troco
            </Detail>
          )}
        </Fact>
      </div>
    </div>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="font-semibold text-pretty wrap-anywhere">{title}</p>
      {children}
    </div>
  );
}

function Detail({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm text-pretty wrap-anywhere text-muted-foreground">
      {children}
    </p>
  );
}
