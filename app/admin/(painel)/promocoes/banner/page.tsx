import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SlideList } from "@/components/admin/banner/slide-list";
import { ProductListSkeleton } from "@/components/admin/products/product-skeletons";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { slideStatuses } from "@/lib/panel/slides";
import { requireAdmin } from "@/services/auth";
import { readPanelProducts } from "@/services/panel-products";
import { readPanelSlides } from "@/services/panel-slides";

export const metadata: Metadata = { title: "Banner" };

export const instant = false;

export default async function BannerPage() {
  // Antes do Suspense: o desvio sai como resposta, sem nada do painel.
  await requireAdmin();

  return (
    <AdminPage title="Banner">
      <Suspense fallback={<ProductListSkeleton label="Carregando o banner" />}>
        <Banner />
      </Suspense>
    </AdminPage>
  );
}

async function Banner() {
  const [slides, { products, categories }] = await Promise.all([
    readPanelSlides(),
    readPanelProducts(),
  ]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-[min(0.75rem,4vw)]">
      <Link
        href="/admin/promocoes"
        className="-mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
      >
        <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
        Voltar às promoções
      </Link>
      <SlideList
        slides={slides}
        statuses={slideStatuses(slides, {
          products,
          categories,
          now: new Date(),
        })}
      />
    </div>
  );
}
