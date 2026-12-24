import Image from "next/image";
import type { ReactNode } from "react";
import { CopperPot } from "@/components/brand/copper-pot";
import { Price } from "@/components/store/product/price";
import { formatBRL } from "@/lib/calculations/money";
import { comboSavingsCents } from "@/lib/catalog/price-view";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import styles from "./combo-stages.module.css";

/** O palco do combo, sem link: a loja e a prévia do painel dão a `action`. */
export function ComboCardView({
  combo,
  products,
  action,
}: {
  combo: Product;
  products: Product[];
  action: ReactNode;
}) {
  const { name, image, sceneId, comboItems } = combo;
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
      <div className="relative flex flex-col p-[min(1.5rem,7.5vw)] wrap-anywhere sm:p-8">
        <h3 className="font-display text-[min(1.75rem,11vw)]/[1.1] text-balance sm:text-4xl/[1.08]">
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
          {action}
        </div>
      </div>
    </article>
  );
}
