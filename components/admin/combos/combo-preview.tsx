import { ArrowRight } from "lucide-react";
import { FormCard } from "@/components/admin/form";
import { ComboCardView } from "@/components/store/home/combo-card-view";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { previewLabel } from "@/lib/panel/products";
import type { Product } from "@/types/catalog";

/** O combo da loja com o que está no formulário. Só para olhar. */
export function ComboPreview({
  combo,
  products,
  isHidden,
  isSoldOut,
}: {
  combo: Product;
  /** Os produtos que a loja conhece. */
  products: Product[];
  isHidden: boolean;
  isSoldOut: boolean;
}) {
  return (
    <FormCard title="Como sai na loja">
      {isHidden ? (
        <p className="font-semibold">Escondido: os clientes não veem</p>
      ) : (
        isSoldOut && (
          <p className="font-semibold text-pretty">
            Esgotado: não aparece em “Mesa completa”, na página inicial
          </p>
        )
      )}
      {/* O leitor de tela ouve o resumo; o card, inerte, fica de fora. */}
      <div
        role="img"
        aria-label={previewLabel({ ...combo, isAvailable: !isSoldOut })}
      >
        <div inert className="mx-auto max-w-md pt-6">
          <ComboCardView
            combo={combo}
            products={products}
            action={
              <span
                className={buttonVariants({
                  variant: "scene",
                  size: "lg",
                  className: wrap.button,
                })}
              >
                Montar combo
                <ArrowRight strokeWidth={2} />
              </span>
            }
          />
        </div>
      </div>
    </FormCard>
  );
}
