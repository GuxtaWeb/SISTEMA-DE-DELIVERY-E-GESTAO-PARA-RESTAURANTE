import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CopperPot } from "@/components/brand/copper-pot";
import { Price } from "@/components/store/product/price";
import { buttonVariants } from "@/components/ui/button";
import { formatBRL } from "@/lib/calculations/money";
import { comboSavingsCents } from "@/lib/catalog/price-view";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import styles from "./combo-stages.module.css";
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
            <Combo combo={combo} products={products} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Combo({ combo, products }: { combo: Product; products: Product[] }) {
  const { slug, name, image, sceneId, comboItems } = combo;
  const savingsCents = comboSavingsCents(combo, products);

  return (
    <article
      className={styles.combo}
      style={sceneStyle(scenes[sceneId].palette)}
    >
      <div className={styles.wall} />
      <div className={styles.dish}>
        {image ? (
          <Image
            {...image}
            alt=""
            sizes="(width >= 48rem) 520px, 86vw"
          />
        ) : (
          <CopperPot />
        )}
      </div>
      <div className="relative flex flex-col p-6 sm:p-8">
        <h3 className="font-display text-[1.75rem]/[1.1] text-balance sm:text-4xl/[1.08]">
          {name}
        </h3>
        <ul className="mt-3 mb-6 space-y-1 text-scene-muted sm:text-lg">
          {comboItems.map(({ productId, quantity }) => {
            const item = products.find(({ id }) => id === productId);
            return (
              item && (
                <li key={productId} className="flex gap-3">
                  <span className="font-bold text-scene-ink tabular-nums">
                    {quantity}
                  </span>
                  {item.name}
                </li>
              )
            );
          })}
        </ul>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div>
            <Price product={combo} className="text-2xl" />
            {savingsCents > 0 && (
              <p className="text-scene-muted">
                {formatBRL(savingsCents)} a menos que separado
              </p>
            )}
          </div>
          <Link
            href={`/produto/${slug}`}
            className={buttonVariants({ variant: "scene", size: "lg" })}
          >
            Montar combo
            <ArrowRight strokeWidth={2} />
          </Link>
        </div>
      </div>
    </article>
  );
}
