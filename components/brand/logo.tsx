import { nameLines } from "@/lib/brand/name-lines";
import { titleWidth } from "@/lib/scenes/title-width";
import type { Brand } from "@/types/restaurant";
import { BrandMark } from "./brand-mark";
import type { CSSProperties } from "react";

type Props = {
  brand: Brand;
  className?: string;
  /** Largura, em letras, até onde o nome segue em uma linha. */
  fits?: number;
};

/**
 * O tamanho da letra define o do conjunto. Nome comprido quebra em linhas e
 * encolhe até caber em `--logo-room`, a largura que quem usa deixa para ele.
 */
export function Logo({ brand, className = "text-2xl", fits }: Props) {
  const lines = nameLines(brand.name, { fits });
  const widest = Math.max(...lines.map(titleWidth));

  return (
    <span
      className={`inline-flex items-center gap-[0.4em] font-display leading-none ${className}`}
    >
      <BrandMark className="size-[1.7em] shrink-0" />
      {lines.length > 1 && <span className="sr-only">{brand.name}</span>}
      <span
        aria-hidden={lines.length > 1 || undefined}
        className="text-[min(1em,calc(var(--logo-room,14em)/var(--widest)))] leading-[1.1] whitespace-nowrap"
        style={{ "--widest": widest.toFixed(2) } as CSSProperties}
      >
        {lines.map((line, index) => (
          <span key={index} className="block">
            {line}
          </span>
        ))}
      </span>
    </span>
  );
}
