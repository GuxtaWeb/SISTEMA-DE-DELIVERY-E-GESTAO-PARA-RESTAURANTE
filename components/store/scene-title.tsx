import { Fragment, type CSSProperties } from "react";
import { titleWidth } from "@/lib/scenes/title-width";

type Props = {
  lines: string[];
  /** Só um título da página é h1. */
  as?: "h1" | "h2" | "p";
};

/**
 * Título do palco. A linha mais larga define o tamanho: cresce até quase
 * encostar nas laterais do celular e nunca corta, qualquer que seja o texto.
 */
export function SceneTitle({ lines, as: Tag = "h1" }: Props) {
  const widestLine = Math.max(...lines.map(titleWidth));

  return (
    // Com contraste forçado, a tarja que o navegador põe atrás de cada linha
    // cobriria o pé das letras da linha de cima.
    <Tag
      className="grid pb-[0.24em] font-display text-[min(9cqh,calc(88cqw/var(--widest-line)))] leading-[1.02] tracking-[-0.012em] text-scene-ink transition-colors duration-(--scene-duration) forced-colors:text-[CanvasText] forced-colors:forced-color-adjust-none"
      style={{ "--widest-line": widestLine.toFixed(2) } as CSSProperties}
    >
      {lines.map((line, index) => (
        // Linhas podem se repetir; o texto na chave refaz a animação na troca.
        <Fragment key={`${index}-${line}`}>
          {/* A folga deixa acento e cedilha dentro da máscara. */}
          <span className="-my-[0.16em] block overflow-clip py-[0.16em]">
            <span data-part="line" className="block">
              {line}
            </span>
          </span>{" "}
        </Fragment>
      ))}
    </Tag>
  );
}
