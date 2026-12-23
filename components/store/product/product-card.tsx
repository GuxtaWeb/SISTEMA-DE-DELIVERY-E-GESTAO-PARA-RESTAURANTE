import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { dishName } from "@/lib/catalog/dish-name";
import { canQuickAdd } from "@/lib/catalog/selection";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import { DishFrame } from "./dish-frame";
import { Price } from "./price";
import styles from "./product-card.module.css";
import { ProductTag } from "./product-tag";
import { QuickAdd } from "./quick-add";

type Props = { product: Product; isUrgent?: boolean };

/** Um produto na lista do cardápio. O card inteiro abre a página dele. */
export function ProductCard({ product, isUrgent }: Props) {
  const { id, slug, name, description, sceneId, isAvailable } = product;

  return (
    <article
      data-product
      className={styles.card}
      style={sceneStyle(scenes[sceneId].palette)}
    >
      <DishFrame
        product={product}
        sizes="(width >= 40rem) 300px, 112px"
        isUrgent={isUrgent}
        transitionName={dishName(slug)}
        className={styles.photo}
      >
        <div className={styles.tag}>
          <ProductTag product={product} />
        </div>
      </DishFrame>
      <h3 className={`${styles.name} text-lg/snug font-bold sm:text-xl/snug`}>
        <Link
          href={`/produto/${slug}`}
          // Traz o conteúdo junto, para o prato já ter onde pousar.
          prefetch
          className="after:absolute after:inset-0"
        >
          {name}
        </Link>
      </h3>
      <p
        className={`${styles.description} mt-1 line-clamp-2 text-sm/snug text-pretty text-muted-foreground sm:line-clamp-3 sm:text-base/snug`}
      >
        {description}
      </p>
      <Price
        product={product}
        className={`${styles.price} sm:mt-2 sm:text-lg ${isAvailable ? "" : "text-muted-foreground *:text-current"}`}
      />
      <div className={`${styles.action} relative`}>
        {canQuickAdd(product) ? (
          <QuickAdd productId={id} name={name} isOnScene />
        ) : (
          isAvailable && (
            <span
              aria-hidden="true"
              className="grid size-12 place-items-center rounded-full bg-scene-accent text-scene-accent-ink"
            >
              <ArrowRight className="size-5" strokeWidth={2} />
            </span>
          )
        )}
      </div>
    </article>
  );
}
