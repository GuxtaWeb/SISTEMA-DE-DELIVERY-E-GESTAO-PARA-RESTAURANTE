import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { dishName } from "@/lib/catalog/dish-name";
import { canQuickAdd } from "@/lib/catalog/selection";
import type { Product } from "@/types/catalog";
import { CardArrow, ProductCardView } from "./product-card-view";
import { QuickAdd } from "./quick-add";

type Props = { product: Product; isUrgent?: boolean };

/** Um produto na lista do cardápio. O card inteiro abre a página dele. */
export function ProductCard({ product, isUrgent }: Props) {
  const { id, slug, name, isAvailable } = product;

  return (
    <ProductCardView
      product={product}
      isUrgent={isUrgent}
      transitionName={dishName(slug)}
      title={
        <Link
          href={`/produto/${slug}`}
          // Traz o conteúdo junto, para o prato já ter onde pousar.
          prefetch
          className="after:absolute after:inset-0"
        >
          {name}
        </Link>
      }
      action={
        canQuickAdd(product) ? (
          <QuickAdd productId={id} name={name} isOnScene />
        ) : (
          isAvailable && (
            <CardArrow>
              <ArrowRight className="size-5" strokeWidth={2} />
            </CardArrow>
          )
        )
      }
    />
  );
}
