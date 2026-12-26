"use client";

import { Check, Plus } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { addToCart } from "@/lib/cart/add-to-cart";

type Props = {
  productId: string;
  name: string;
  /** Sobre um palco, o botão usa a cor de destaque da cena. */
  isOnScene?: boolean;
  className?: string;
};

/** Põe uma unidade no carrinho sem sair da página. */
export function QuickAdd({
  productId,
  name,
  isOnScene = false,
  className = "",
}: Props) {
  const [justAdded, setJustAdded] = useState(0);

  useEffect(() => {
    if (!justAdded) return;
    const timer = setTimeout(() => setJustAdded(0), 1400);
    return () => clearTimeout(timer);
  }, [justAdded]);

  function add(event: MouseEvent<HTMLButtonElement>) {
    addToCart(
      { productId, options: [], note: "", quantity: 1 },
      name,
      event.currentTarget,
    );
    setJustAdded((times) => times + 1);
  }

  const Icon = justAdded ? Check : Plus;
  const colors = isOnScene
    ? "bg-scene-accent text-scene-accent-ink"
    : "bg-primary text-primary-foreground hover:bg-[color-mix(in_oklab,var(--primary),var(--foreground)_16%)]";

  return (
    <button
      type="button"
      aria-label={`Adicionar ${name} ao carrinho`}
      onClick={add}
      className={`grid size-12 shrink-0 max-[19rem]:size-[max(44px,14vw)] cursor-pointer place-items-center rounded-full transition-[background-color,scale] duration-120 active:scale-90 ${colors} ${className}`}
    >
      <Icon
        key={justAdded}
        className={`size-5 ${justAdded ? "animate-pop" : ""}`}
        strokeWidth={2}
      />
    </button>
  );
}
