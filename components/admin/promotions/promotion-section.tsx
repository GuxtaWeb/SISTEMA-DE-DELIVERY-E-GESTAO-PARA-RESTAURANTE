"use client";

import Link from "next/link";
import { useId } from "react";
import { useMinute } from "@/hooks/use-minute";
import { toLocalInput } from "@/lib/calculations/local-time";
import { viewPrice } from "@/lib/catalog/price-view";
import { toStoreProduct } from "@/lib/panel/combos";
import { promoNote, promoSummary } from "@/lib/panel/products";
import { groupPromotions, promotionWarnings } from "@/lib/panel/promotions";
import type { PanelCategory, PanelProduct } from "@/types/panel";
import { MenuLinkRow } from "./menu-link-row";

type Props = {
  products: PanelProduct[];
  categories: PanelCategory[];
  timeZone: string;
  /** O instante do servidor: vale até o relógio da tela responder. */
  now: string;
};

const GROUPS = [
  ["running", "Valendo agora"],
  ["upcoming", "Vai começar"],
  ["ended", "Já acabou"],
] as const;

export function PromotionSection({
  products,
  categories,
  timeZone,
  now,
}: Props) {
  const id = useId();
  const minute = useMinute() ?? new Date(now);
  const groups = groupPromotions(products, minute);
  const isEmpty = GROUPS.every(([key]) => groups[key].length === 0);
  const local = (iso: string) => toLocalInput(iso, timeZone);

  /** Até quando vale, quando começa ou quando acabou. */
  const period = (product: PanelProduct) =>
    promoNote(product, minute, timeZone) ??
    promoSummary(
      "",
      product.promoEndsAt ? local(product.promoEndsAt) : "",
      local(minute.toISOString()),
    );

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-semibold">
        Promoções
      </h2>
      {isEmpty ? (
        <p className="rounded-lg border p-4 text-pretty text-muted-foreground">
          Nenhuma promoção. Para criar, abra um{" "}
          <Link
            href="/admin/produtos"
            className="font-semibold text-foreground underline underline-offset-4"
          >
            produto
          </Link>{" "}
          ou um combo, ligue “Em promoção” e escreva o preço.
        </p>
      ) : (
        GROUPS.map(
          ([key, title]) =>
            groups[key].length > 0 && (
              <div key={key} className="flex flex-col gap-2">
                <h3 className="font-semibold">{title}</h3>
                <ul className="flex flex-col gap-2">
                  {groups[key].map((product) => (
                    <li key={product.id}>
                      <MenuLinkRow
                        product={product}
                        sceneId={
                          toStoreProduct(product, categories, minute).sceneId
                        }
                        price={viewPrice({
                          priceCents: product.priceCents,
                          promoPriceCents: product.promoPriceCents,
                          optionGroups: [],
                        })}
                      >
                        <span className="block text-sm text-muted-foreground">
                          {period(product)}
                        </span>
                        {promotionWarnings(product, {
                          products,
                          categories,
                          now: minute,
                        }).map((warning) => (
                          <span
                            key={warning}
                            className="block text-sm font-semibold"
                          >
                            {warning}
                          </span>
                        ))}
                      </MenuLinkRow>
                    </li>
                  ))}
                </ul>
              </div>
            ),
        )
      )}
    </section>
  );
}
