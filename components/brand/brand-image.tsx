import Image from "next/image";
import { logoRatio, PLATES } from "@/lib/brand/logo-plate";
import type { BrandLogo } from "@/types/restaurant";

type Props = {
  logo: BrandLogo;
  /** O nome do restaurante; vazio quando ele já está escrito do lado. */
  alt: string;
  /** Medidas do conjunto, placa incluída, em CSS. */
  height: string;
  maxWidth: string;
  /** A maior largura na tela, para o `next/image` escolher o arquivo. */
  pixels: number;
};

/**
 * O logotipo sem esticar, sobre a placa dele. O tamanho vem todo do CSS: nada
 * muda de lugar quando o arquivo chega.
 */
export function BrandImage({ logo, alt, height, maxWidth, pixels }: Props) {
  const { src, width, plate, crop } = logo;
  const ratio = logoRatio(logo).toFixed(4);
  const pad = plate ? `calc(${height} * 0.08)` : "0px";
  const frame = crop ?? { left: 0, top: 0, width: 1, height: 1 };
  const percent = (value: number) => `${(100 * value).toFixed(3)}%`;

  return (
    <span
      className="inline-flex shrink-0 overflow-hidden"
      style={{
        padding: pad,
        borderRadius: `calc(${height} * 0.18)`,
        background: plate ? PLATES[plate] : undefined,
      }}
    >
      <span
        className="relative block overflow-hidden"
        style={{
          width: `min((${height} - 2 * ${pad}) * ${ratio}, ${maxWidth} - 2 * ${pad})`,
          aspectRatio: ratio,
        }}
      >
        <Image
          src={src}
          alt={alt}
          width={width}
          height={logo.height}
          sizes={`${Math.ceil(pixels / frame.width)}px`}
          loading="eager"
          className="absolute max-w-none"
          // Recortado, o quadro aumenta até a parte pintada ocupar o lugar.
          style={{
            width: percent(1 / frame.width),
            height: percent(1 / frame.height),
            left: percent(-frame.left / frame.width),
            top: percent(-frame.top / frame.height),
          }}
        />
      </span>
    </span>
  );
}
