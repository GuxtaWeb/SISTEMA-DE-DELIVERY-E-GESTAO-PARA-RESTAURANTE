import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import type { Product } from "@/types/catalog";
import { ComboCardView } from "./combo-card-view";
import { SectionTitle } from "./section-title";

/** `products` é o cardápio inteiro: o combo só guarda quais itens reúne. */
export function ComboStages({ products }: { products: Product[] }) {
  const combos = products.filter(
    ({ comboItems, isAvailable }) => comboItems.length > 0 && isAvailable,
  );
  if (combos.length === 0) return null;

  return (
    <section aria-labelledby="combos" className="section">
      <SectionTitle id="combos" title="Mesa completa" />
      <ul className="mt-12 grid gap-12 md:grid-cols-2 md:gap-6">
        {combos.map((combo) => (
          <li key={combo.id} className="reveal">
            <ComboCardView
              combo={combo}
              products={products}
              action={
                <Link
                  href={`/produto/${combo.slug}`}
                  className={buttonVariants({
                  variant: "scene",
                  size: "lg",
                  className: wrap.button,
                })}
                >
                  Montar combo
                  <ArrowRight strokeWidth={2} />
                </Link>
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
