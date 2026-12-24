"use client";

import { useBrand } from "@/components/brand/brand-context";
import { BrandImage } from "@/components/brand/brand-image";
import { BrandMark } from "@/components/brand/brand-mark";

/* A marca no rodapé, que é do servidor: o logotipo vem do contexto. */

export function FooterLogo() {
  const { logo, name } = useBrand();
  if (!logo) return null;

  return (
    <p className="mb-5 flex">
      <BrandImage
        logo={logo}
        alt={name}
        height="5rem"
        maxWidth="min(16rem, 70vw)"
        pixels={256}
      />
    </p>
  );
}

/** O símbolo do lado do nome grande, só de quem não tem logotipo. */
export function FooterSymbol() {
  return useBrand().logo ? null : <BrandMark className="size-[0.95em] shrink-0" />;
}
