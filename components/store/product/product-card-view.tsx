import type { ReactNode } from "react";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import { DishFrame } from "./dish-frame";
import { Price } from "./price";
import styles from "./product-card.module.css";
import { ProductTag } from "./product-tag";

type Props = {
  product: Product;
  /** O que vai dentro do título: o link da loja, ou só o nome. */
  title: ReactNode;
  action: ReactNode;
  transitionName?: string;
  isUrgent?: boolean;
};

/** O desenho do card, sem link nem carrinho: serve à prévia do painel. */
export function ProductCardView({
  product,
  title,
  action,
  transitionName,
  isUrgent,
}: Props) {
  const { description, sceneId, isAvailable } = product;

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
        transitionName={transitionName}
        className={styles.photo}
      >
        <div className={styles.tag}>
          <ProductTag product={product} />
        </div>
      </DishFrame>
      <h3 className={`${styles.name} text-lg/snug font-bold sm:text-xl/snug`}>
        {title}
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
      <div className={`${styles.action} relative`}>{action}</div>
    </article>
  );
}

/** A seta de quem precisa abrir a página para pedir. */
export function CardArrow({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-12 place-items-center rounded-full bg-scene-accent text-scene-accent-ink"
    >
      {children}
    </span>
  );
}
