import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { brand } from "@/config/brand";
import { BrandSection } from "./_components/brand-section";
import { ScenesSection } from "./_components/scenes-section";
import { SurfacesSection } from "./_components/surfaces-section";
import { TypeSection } from "./_components/type-section";

export const metadata: Metadata = { title: "Identidade visual" };

/** Quadro de referência para quem desenvolve. Não existe no site publicado. */
export default function IdentityPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <main className="mx-auto max-w-7xl px-5 py-6 sm:px-10 sm:py-8">
      <header className="flex items-center justify-between gap-4">
        <Logo brand={{ ...brand, logo: null }} />
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Abertura
        </Link>
      </header>

      <h1 className="mt-14 max-w-[16ch] font-display text-5xl leading-none text-balance sm:mt-20 sm:text-7xl">
        A comida acende a cena
      </h1>
      <p className="mt-5 max-w-[56ch] text-lg text-muted-foreground">
        O tacho de cobre fica no mesmo lugar. O que está dentro dele define a
        luz, o palco e a cor de cada botão. Tudo aqui é componente em uso, não
        desenho.
      </p>

      <BrandSection />
      <ScenesSection />
      <TypeSection />
      <SurfacesSection />
    </main>
  );
}
