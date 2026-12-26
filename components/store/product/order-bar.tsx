"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { openCart } from "@/components/store/cart/open-cart";
import { Button, buttonVariants } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { useCartCount } from "@/hooks/use-cart";
import { formatBRL } from "@/lib/calculations/money";
import { MAX_QUANTITY } from "@/lib/cart/cart";
import type { Cents } from "@/types/order";

type Props = {
  mode: "new" | "added" | "edit";
  name: string;
  quantity: number;
  totalCents: Cents;
  onQuantity: (quantity: number) => void;
};

/** Quantidade e o botão de pedir, presos embaixo enquanto se escolhe. */
export function OrderBar(props: Props) {
  return (
    <div
      data-bottom-bar
      className="sticky bottom-0 z-10 -mx-5 border-t-2 border-foreground bg-background px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:pb-5"
    >
      {props.mode === "added" ? (
        <NextStep name={props.name} />
      ) : (
        <Order {...props} />
      )}
    </div>
  );
}

function Order({ mode, name, quantity, totalCents, onQuantity }: Props) {
  return (
    <div className="flex items-center gap-3 max-[19rem]:flex-wrap">
      <Stepper
        value={quantity}
        label={name}
        max={MAX_QUANTITY}
        onChange={onQuantity}
      />
      <Button type="submit" size="lg" className="min-w-0 flex-1 max-[19rem]:h-auto max-[19rem]:min-h-12 max-[19rem]:basis-full max-[19rem]:flex-wrap max-[19rem]:gap-y-0 max-[19rem]:px-4 max-[19rem]:py-1">
        {mode === "edit" ? "Salvar" : "Adicionar"}
        <span
          key={totalCents}
          className="ml-auto animate-roll tabular-nums max-[19rem]:ml-0 sm:ml-3"
        >
          {formatBRL(totalCents)}
        </span>
      </Button>
    </div>
  );
}

/** Já está no carrinho: ou continua escolhendo, ou vai fechar. */
function NextStep({ name }: { name: string }) {
  const count = useCartCount();
  const block = useRef<HTMLDivElement>(null);

  // O botão que tinha o foco sumiu. Vai para o bloco, e não para um link:
  // quem segura o Enter sairia da página sem querer.
  useEffect(() => block.current?.focus({ preventScroll: true }), []);

  return (
    <div ref={block} tabIndex={-1} className="animate-roll outline-none">
      <p className="mb-3 flex items-center gap-2 font-semibold">
        <Check className="size-5 text-primary" strokeWidth={2.5} />
        {name} no carrinho
      </p>
      <div className="flex gap-2 max-[19rem]:flex-col">
        <Link
          href="/cardapio"
          className={buttonVariants({
            variant: "outline",
            size: "nav",
            className: "flex-1 max-[19rem]:flex-none",
          })}
        >
          Escolher mais
        </Link>
        <Link
          href="/carrinho"
          prefetch={false}
          onClick={openCart}
          data-cart-target
          className={buttonVariants({ size: "nav", className: "flex-1 max-[19rem]:flex-none" })}
        >
          Ver carrinho
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary-foreground px-1.5 text-sm font-bold text-primary tabular-nums">
            {count}
          </span>
        </Link>
      </div>
    </div>
  );
}
