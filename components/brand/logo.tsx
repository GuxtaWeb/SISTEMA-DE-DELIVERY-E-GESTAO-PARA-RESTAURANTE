import { logoRatio, WIDE } from "@/lib/brand/logo-plate";
import { nameLines } from "@/lib/brand/name-lines";
import { titleWidth } from "@/lib/scenes/title-width";
import type { Brand } from "@/types/restaurant";
import { BrandImage } from "./brand-image";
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
 * Com logotipo, o largo entra sozinho; o outro, no lugar do símbolo.
 */
export function Logo({ brand, className = "text-2xl", fits }: Props) {
  const { logo, name } = brand;
  const ratio = logo ? logoRatio(logo) : 0;
  const frame = `inline-flex items-center gap-[0.4em] font-display leading-none ${className}`;

  if (logo && ratio > WIDE) {
    return (
      <span className={frame}>
        <BrandImage
          logo={logo}
          alt={name}
          height="2em"
          // O lugar do nome mais o do símbolo.
          maxWidth="min(var(--logo-room, 14em) + 2.1em, 11em)"
          pixels={264}
        />
      </span>
    );
  }

  const lines = nameLines(name, { fits });
  const widest = Math.max(...lines.map(titleWidth));

  return (
    <span className={frame}>
      {logo ? (
        <BrandImage
          logo={logo}
          alt=""
          height="2em"
          maxWidth="3.2em"
          pixels={80}
        />
      ) : (
        <BrandMark className="size-[1.7em] shrink-0" />
      )}
      {lines.length > 1 && <span className="sr-only">{name}</span>}
      <span
        aria-hidden={lines.length > 1 || undefined}
        className="text-[min(var(--tallest),calc((var(--logo-room,14em)-var(--logo-extra))/var(--widest)))] leading-[1.1] whitespace-nowrap"
        style={
          {
            "--widest": widest.toFixed(2),
            // Três linhas inteiras passariam da altura do cabeçalho.
            "--tallest": lines.length > 2 ? "0.75em" : "1em",
            // O que o logotipo passa da largura do símbolo.
            "--logo-extra": `${logo ? Math.max(0, Math.min(2 * ratio, 3.2) - 1.7).toFixed(2) : 0}em`,
          } as CSSProperties
        }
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
