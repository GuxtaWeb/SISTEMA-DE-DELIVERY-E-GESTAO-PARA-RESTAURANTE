import { useId, type ReactNode } from "react";

type Props = { number: number; title: string; children: ReactNode };

/** As etapas, escritas uma vez: o esqueleto mostra as mesmas do formulário. */
export const steps = {
  customer: { number: 1, title: "Quem está pedindo?" },
  receiving: { number: 2, title: "Como você quer receber?" },
  payment: { number: 3, title: "Como vai pagar?" },
  review: { number: 4, title: "Confira o pedido" },
};

export function ReviewTitle({ id }: { id?: string }) {
  return (
    <h2
      id={id}
      className="flex items-baseline gap-3 font-display text-[1.4rem]/tight tracking-[-0.01em] lg:text-xl/tight"
    >
      <span className="text-primary">{steps.review.number}</span>
      {steps.review.title}
    </h2>
  );
}

/** Uma etapa do checkout. A ordem é a de quem anota um pedido por telefone. */
export function CheckoutStep({ number, title, children }: Props) {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="border-t border-dashed border-foreground/25 py-8 first:border-0 first:pt-2 lg:py-10"
    >
      <h2
        id={id}
        className="mb-6 flex items-baseline gap-3 font-display text-[1.4rem]/tight tracking-[-0.01em] sm:text-2xl/tight"
      >
        <span className="text-primary">{number}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
