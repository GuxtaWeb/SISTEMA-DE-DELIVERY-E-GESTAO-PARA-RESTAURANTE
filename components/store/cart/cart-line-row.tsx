import Link from "next/link";
import { DishFrame } from "@/components/store/product/dish-frame";
import { Stepper } from "@/components/ui/stepper";
import { formatBRL } from "@/lib/calculations/money";
import { cartStore } from "@/lib/cart/browser-cart";
import { MAX_QUANTITY, setQuantity } from "@/lib/cart/cart";
import { describeOptions } from "@/lib/cart/cart-lines";
import { announce } from "@/lib/utils/announce";
import type { CartLine } from "@/types/cart";

type Props = {
  line: CartLine;
  /** A pessoa vai para outra página: a gaveta precisa fechar. */
  onLeave?: () => void;
};

const problemText = {
  unavailable: "Acabou por hoje. Tire do carrinho para continuar.",
  options_changed: "As opções deste prato mudaram. Edite para continuar.",
};

export function CartLineRow({ line, onLeave }: Props) {
  const { key, position, item, product, options, problem, totals } = line;

  function changeQuantity(quantity: number) {
    cartStore.update((cart) => setQuantity(cart, key, quantity));
    if (quantity === 0) announce(`${product.name} saiu do carrinho`);
  }

  return (
    <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-4 pt-6 pb-4 max-[19rem]:grid-cols-[minmax(0,1fr)] max-[19rem]:gap-y-3">
      <DishFrame
        product={{ ...product, isAvailable: problem !== "unavailable" }}
        sizes="76px"
        className="aspect-square self-start max-[19rem]:w-[4.75rem] [--dish-inset:-14%_3%_7%] [--frame-radius:1.15rem]"
      />
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3 max-[19rem]:flex-wrap">
          <h3 className="leading-snug font-bold wrap-anywhere">
            {product.name}
          </h3>
          {problem === null && (
            <p
              key={totals.totalCents}
              className="animate-roll font-bold tabular-nums"
            >
              {formatBRL(totals.totalCents)}
            </p>
          )}
        </div>
        {options.length > 0 && (
          <p className="text-sm text-pretty wrap-anywhere text-muted-foreground">
            {describeOptions(options)}
          </p>
        )}
        {item.note && (
          <p className="text-sm text-pretty text-muted-foreground italic wrap-anywhere">
            “{item.note}”
          </p>
        )}
        {problem && (
          <p className="mt-1 text-sm font-semibold text-destructive">
            {problemText[problem]}
          </p>
        )}
        <div className="mt-2 -ml-3 flex items-center justify-between max-[19rem]:flex-wrap">
          {problem === "unavailable" ? (
            <span />
          ) : (
            <Link
              href={`/produto/${product.slug}?item=${position}`}
              prefetch={false}
              onClick={onLeave}
              aria-label={`Editar ${product.name}`}
              className="inline-flex h-12 items-center rounded-full px-3 text-sm font-semibold underline decoration-current/35 underline-offset-4 hover:decoration-current"
            >
              Editar
            </Link>
          )}
          <Stepper
            value={item.quantity}
            label={product.name}
            min={0}
            // Do que acabou, só dá para tirar.
            max={problem === "unavailable" ? item.quantity : MAX_QUANTITY}
            onChange={changeQuantity}
          />
        </div>
      </div>
    </div>
  );
}
