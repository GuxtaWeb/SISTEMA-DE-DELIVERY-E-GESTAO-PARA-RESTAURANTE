import Link from "next/link";
import { DishFrame } from "@/components/store/product/dish-frame";
import { Price } from "@/components/store/product/price";
import { QuickAdd } from "@/components/store/product/quick-add";
import { canQuickAdd } from "@/lib/catalog/selection";
import type { Product } from "@/types/catalog";
import styles from "./best-sellers.module.css";
import { SectionTitle } from "./section-title";

export function BestSellers({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    // O prato escondido à direita não pode criar rolagem lateral.
    <section aria-labelledby="mais-pedidos" className="section overflow-x-clip">
      <SectionTitle id="mais-pedidos" title="Mais pedidos" />
      <ol className={`${styles.board} mt-5 sm:mt-8`}>
        {products.map((product, index) => (
          <Row key={product.id} product={product} position={index + 1} />
        ))}
      </ol>
    </section>
  );
}

function Row({ product, position }: { product: Product; position: number }) {
  const { id, slug, name, description } = product;

  return (
    <li data-product className={styles.row}>
      <DishFrame
        product={product}
        sizes="84px"
        className="aspect-square [--dish-inset:-14%_3%_6%] [--frame-radius:1.25rem] lg:hidden"
      />
      <span
        aria-hidden="true"
        className="hidden font-display text-3xl text-primary tabular-nums lg:block"
      >
        {position}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h3 className="text-lg/snug font-bold lg:text-xl">
            {/* Área de toque de 48 px sem mexer no desenho nem no anel de foco. */}
            <Link
              href={`/produto/${slug}`}
              className="relative block after:absolute after:inset-x-0 after:-inset-y-3 hover:text-primary focus-visible:after:hidden"
            >
              {name}
            </Link>
          </h3>
          <span
            aria-hidden="true"
            className={`${styles.leader} hidden sm:block`}
          />
          <Price product={product} className="w-full sm:w-auto sm:text-lg" />
        </div>
        <p className="mt-0.5 hidden text-pretty text-muted-foreground sm:block">
          {description}
        </p>
      </div>
      {canQuickAdd(product) ? (
        <QuickAdd productId={id} name={name} />
      ) : (
        <Link
          href={`/produto/${slug}`}
          aria-label={`Escolher as opções de ${name}`}
          className="flex h-12 w-fit items-center rounded-full border border-input px-4 text-sm font-semibold transition-colors hover:bg-muted"
        >
          Escolher
        </Link>
      )}
      <div aria-hidden="true" className={styles.visual}>
        <DishFrame
          product={product}
          sizes="(width >= 64rem) 460px, 1px"
          className="h-full [--dish-inset:-4%_9%_11%]"
        />
      </div>
    </li>
  );
}
