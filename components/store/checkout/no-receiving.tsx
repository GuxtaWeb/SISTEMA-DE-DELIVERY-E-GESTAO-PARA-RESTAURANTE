import Link from "next/link";
import { useEffect, useEffectEvent } from "react";
import { PotNotice } from "@/components/store/cart/cart-notice";
import { PhoneLink } from "@/components/store/order/phone-link";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { NO_DELIVERY } from "@/lib/checkout/blocker";
import type { CartLine } from "@/types/cart";
import type { PlaceOrder } from "./use-place-order";

type Props = {
  phone: string | null;
  /** Null enquanto o carrinho não chega. */
  lines: CartLine[] | null;
  findSent: PlaceOrder["findSent"];
};

/** Sem entrega nem retirada, no lugar de um formulário que não daria para enviar. */
export function NoReceiving({ phone, lines, findSent }: Props) {
  // Quem pediu antes de a entrega sair do ar ainda é levado ao pedido.
  const search = useEffectEvent(() => {
    if (lines) void findSent(lines);
  });
  const isReady = lines !== null;
  useEffect(() => search(), [isReady]);

  return (
    <div className="grid min-h-[60svh] grid-cols-[minmax(0,1fr)] pb-16">
      <PotNotice
        title={NO_DELIVERY}
        text="Por enquanto não dá para fechar o pedido. Seus itens continuam guardados no carrinho."
      >
        <Link
          href="/carrinho"
          className={buttonVariants({ size: "lg", className: wrap.button })}
        >
          Voltar ao carrinho
        </Link>
        {phone && (
          <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2">
            Ou ligue para o restaurante:
            <PhoneLink phone={phone} />
          </p>
        )}
      </PotNotice>
    </div>
  );
}
