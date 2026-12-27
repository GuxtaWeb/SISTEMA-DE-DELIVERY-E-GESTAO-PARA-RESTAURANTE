import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CopperPot } from "@/components/brand/copper-pot";
import { Price } from "@/components/store/product/price";
import { QuickAdd } from "@/components/store/product/quick-add";
import { canQuickAdd } from "@/lib/catalog/selection";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import styles from "./featured-posters.module.css";
import { SectionTitle } from "./section-title";

export function FeaturedPosters({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="destaques" className="section">
      <SectionTitle id="destaques" title="Para sair do de sempre" />
      {/* scroll-px: no Tab, o cartaz que só aparece na beirada é trazido. */}
      <ul
        data-scroll
        className="-mx-5 mt-4 flex snap-x snap-mandatory scroll-px-12 gap-4 overflow-x-auto px-5 pt-10 pb-2 scrollbar-none sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-0"
      >
        {products.map((product) => (
          <li
            key={product.id}
            className="reveal w-[82%] max-[19rem]:w-[94%] shrink-0 snap-center sm:w-[46%] lg:w-auto"
          >
            <Poster product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Poster({ product }: { product: Product }) {
  const { id, slug, name, description, image, sceneId } = product;

  return (
    <article
      data-product
      className={styles.poster}
      style={sceneStyle(scenes[sceneId].palette)}
    >
      <div className={styles.wall} />
      <div data-dish className={styles.dish}>
        {image ? (
          <Image
            {...image}
            alt=""
            sizes="(width >= 64rem) 360px, (width >= 40rem) 42vw, 70vw"
          />
        ) : (
          <CopperPot />
        )}
      </div>
      <div className="relative flex flex-col p-6 pt-7 max-[19rem]:px-[5vw]">
        <h3 className="font-display text-[1.75rem]/[1.1] text-balance wrap-anywhere max-[19rem]:text-[9.4vw]/[1.1] xl:text-[2.1rem]/[1.08]">
          <Link
            href={`/produto/${slug}`}
            className="after:absolute after:-inset-x-0 after:-top-72 after:bottom-0 after:rounded-[1.75rem]"
          >
            {name}
          </Link>
        </h3>
        <p className="mt-2 mb-5 text-pretty text-scene-muted">{description}</p>
        <div className="mt-auto flex min-h-12 flex-wrap items-center justify-between gap-3">
          <Price product={product} className="text-xl" />
          {canQuickAdd(product) ? (
            <QuickAdd
              productId={id}
              name={name}
              isOnScene
              className="relative"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-12 max-[19rem]:size-[max(44px,14vw)] place-items-center rounded-full bg-scene-accent text-scene-accent-ink"
            >
              <ArrowRight className="size-5" strokeWidth={2} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
