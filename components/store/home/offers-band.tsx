import Image from "next/image";
import Link from "next/link";
import { CopperPot } from "@/components/brand/copper-pot";
import { PaperEdge } from "@/components/store/paper-edge";
import { QuickAdd } from "@/components/store/product/quick-add";
import { formatBRL } from "@/lib/calculations/money";
import { viewPrice } from "@/lib/catalog/price-view";
import { canQuickAdd } from "@/lib/catalog/selection";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { Product } from "@/types/catalog";
import styles from "./offers-band.module.css";
import { SectionTitle } from "./section-title";

/** Faixa acesa com um cupom por produto em promoção. */
export function OffersBand({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <section
      aria-labelledby="promocoes"
      className="bg-scene-stage text-scene-ink"
      style={sceneStyle(scenes.milho.palette)}
    >
      <PaperEdge side="top" className="text-scene-stage" />
      <div className="section py-14 sm:py-20">
        <SectionTitle id="promocoes" title="Mais por menos" />
        <ul className="mt-7 grid gap-4 sm:mt-10 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
          {products.map((product) => (
            <li key={product.id} className="reveal">
              <Coupon product={product} />
            </li>
          ))}
        </ul>
      </div>
      <PaperEdge side="bottom" className="text-scene-stage" />
    </section>
  );
}

function Coupon({ product }: { product: Product }) {
  const { id, slug, name, image, sceneId } = product;
  const { cents, originalCents, isFrom } = viewPrice(product);
  const savedCents = (originalCents ?? cents) - cents;

  return (
    <article data-product className={styles.coupon}>
      <div
        data-dish
        className={styles.stub}
        style={sceneStyle(scenes[sceneId].palette)}
      >
        {image ? (
          <Image {...image} alt="" sizes="140px" className={styles.dish} />
        ) : (
          <CopperPot className={styles.dish} />
        )}
      </div>
      <div className="flex min-w-0 flex-col p-4 sm:p-5">
        <h3 className="text-lg/snug font-bold text-balance">
          <Link
            href={`/produto/${slug}`}
            className="after:absolute after:inset-0"
          >
            {name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          <span className="sr-only">De</span>
          <s>{formatBRL(originalCents ?? cents)}</s>
          <span className="sr-only">por</span>
          {isFrom && " a partir de"}
        </p>
        {/* Em 320 px o botão não cabe ao lado do preço e desce. */}
        <div className="mt-auto flex items-end justify-between gap-2 max-[22.5rem]:flex-wrap">
          <div>
            <p className="font-display text-[clamp(1.3rem,5.6vw,1.7rem)]/tight whitespace-nowrap text-primary tabular-nums max-[19rem]:text-[1.15rem]/tight xl:text-2xl/tight">
              {formatBRL(cents)}
            </p>
            <p className="text-sm font-semibold">
              Economize {formatBRL(savedCents)}
            </p>
          </div>
          {canQuickAdd(product) && (
            <QuickAdd
              productId={id}
              name={name}
              className="relative ml-auto"
            />
          )}
        </div>
      </div>
    </article>
  );
}
