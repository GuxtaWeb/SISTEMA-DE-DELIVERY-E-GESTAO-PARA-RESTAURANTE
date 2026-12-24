import { ArrowRight, Plus } from "lucide-react";
import { FormCard } from "@/components/admin/form";
import {
  CardArrow,
  ProductCardView,
} from "@/components/store/product/product-card-view";
import { canQuickAdd } from "@/lib/catalog/selection";
import { previewLabel } from "@/lib/panel/products";
import type { Product } from "@/types/catalog";

/** O card da loja com o que está no formulário. Só para olhar. */
export function ProductPreview({
  product,
  isHidden,
}: {
  product: Product;
  isHidden: boolean;
}) {
  const Icon = canQuickAdd(product) ? Plus : ArrowRight;

  return (
    <FormCard title="Como sai na loja">
      {isHidden && (
        <p className="font-semibold">Escondido: os clientes não veem</p>
      )}
      {/* O leitor de tela ouve o resumo; o card, inerte, fica de fora. */}
      <div role="img" aria-label={previewLabel(product)}>
        <div inert className="mx-auto max-w-md pt-2 sm:max-w-72">
          <ProductCardView
            product={product}
            title={product.name}
            action={
              product.isAvailable && (
                <CardArrow>
                  <Icon className="size-5" strokeWidth={2} />
                </CardArrow>
              )
            }
          />
        </div>
      </div>
    </FormCard>
  );
}
