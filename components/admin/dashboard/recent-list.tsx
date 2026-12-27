import Link from "next/link";
import { formatBRL } from "@/lib/calculations/money";
import { customerText } from "@/lib/orders/customer";
import { formatOrderTime } from "@/lib/orders/time";
import type { RecentSale } from "@/types/sales";
import { cardStyle } from "./figure-card";

export function RecentList({
  sales,
  timeZone,
  now,
}: {
  sales: RecentSale[];
  timeZone: string;
  now: number;
}) {
  if (sales.length === 0) {
    return (
      <p className={`${cardStyle} text-center text-pretty text-muted-foreground`}>
        Quando você concluir um pedido, ele aparece aqui.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2 tabular-nums">
      {sales.map((sale) => (
        <li key={sale.id}>
          <Link
            href={`/admin/pedidos?pedido=${sale.number}`}
            className={`${cardStyle} flex min-h-11 flex-wrap justify-between gap-x-4 focus-visible:outline-2`}
          >
            <span className="font-semibold underline underline-offset-4">
              Pedido {sale.number}
            </span>{" "}
            <span className="font-semibold">{formatBRL(sale.totalCents)}</span>{" "}
            <span className="basis-full">{customerText(sale.customerName)}</span>{" "}
            <span className="flex basis-full flex-wrap gap-x-4 text-sm text-muted-foreground">
              <span>{formatOrderTime(sale.completedAt, timeZone, now)}</span>{" "}
              {sale.deliveryFeeCents > 0 && (
                <span>inclui {formatBRL(sale.deliveryFeeCents)} de entrega</span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
