import Image from "next/image";
import {
  memo,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import type { Act, Place } from "@/lib/opening/acts";
import type { Depth } from "@/lib/opening/swap";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import { titleWidth } from "@/lib/scenes/title-width";
import type { Picture } from "@/types/catalog";
import styles from "./opening.module.css";

type Props = {
  act: Act;
  order: number;
  state: "active" | "leaving" | "away";
};

type FrontProps = Props & {
  /** Ex.: "1 de 4". */
  position: string;
  /** As imagens de um ato só são buscadas quando ele está para entrar. */
  isWanted: boolean;
};

/** O fundo iluminado e a palavra gigante: tudo o que fica atrás do fogo. */
export const ActBehind = memo(function ActBehind({ act, order, state }: Props) {
  const { picture, wide, tall } = act.burger;

  return (
    <Window act={act} order={order} state={state}>
      <div className={styles.backdrop} />
      <div className={styles.beams} />
      <Layer depth="word">
        <span
          className={styles.word}
          style={{ "--em": titleWidth(act.word) } as CSSProperties}
        >
          {act.word}
        </span>
      </Layer>
      <Layer depth="shadow">
        <span
          className={`${styles.placed} ${styles.shadow}`}
          style={{
            ...placeStyle(wide, tall),
            aspectRatio: picture.width / picture.height,
          }}
        />
      </Layer>
    </Window>
  );
});

/** O hambúrguer e os ingredientes soltos: tudo o que fica na frente do fogo. */
export const ActInFront = memo(function ActInFront({
  act,
  order,
  state,
  position,
  isWanted,
}: FrontProps) {
  const { burger, pieces, corners } = act;
  const isFirst = order === 0;
  // Na chegada, o hambúrguer não divide a internet com as rodelas. Nos outros
  // atos, tudo é buscado antes da vez deles.
  const rest = isFirst ? "lazy" : "eager";

  return (
    <Window
      act={act}
      order={order}
      state={state}
      role="group"
      aria-roledescription="slide"
      aria-label={`${act.word}, ${position}`}
    >
      {isWanted && (
        <>
          <Layer depth="burger">
            <div
              className={styles.placed}
              style={placeStyle(burger.wide, burger.tall)}
            >
              <Shot picture={burger.picture} alt={burger.alt} isFirst={isFirst} />
              <Shot
                picture={burger.firelight}
                className={styles.firelight}
                loading={rest}
              />
            </div>
          </Layer>
          <Layer depth="pieces">
            {pieces.map(({ picture, wide, tall }, nth) => (
              <div
                key={nth}
                className={styles.placed}
                data-wide-only={!tall || undefined}
                style={placeStyle(wide, tall ?? wide, nth + order * 5)}
              >
                <Shot picture={picture} className={styles.floating} loading={rest} />
              </div>
            ))}
          </Layer>
          <Layer depth="corners">
            <div className={styles.corner} data-corner="bottom-left">
              <Shot picture={corners.bottomLeft} loading={rest} />
            </div>
            <div className={styles.corner} data-corner="top-right">
              <Shot picture={corners.topRight} loading={rest} />
            </div>
          </Layer>
        </>
      )}
    </Window>
  );
});

type WindowProps = Props & {
  children: ReactNode;
  role?: string;
  "aria-roledescription"?: string;
  "aria-label"?: string;
};

/**
 * Metade de um ato. A janela recorta e o conteúdo anda ao contrário dela: é
 * assim que a cortina abre sem redesenhar nada. Ver opening-show.ts.
 */
function Window({ act, order, state, children, ...aria }: WindowProps) {
  return (
    <div
      className={styles.window}
      data-act={order}
      data-state={state}
      style={sceneStyle(scenes[act.sceneId].palette)}
      {...aria}
    >
      <div data-content className={styles.layer}>
        {children}
      </div>
    </div>
  );
}

function Layer({ depth, children }: { depth: Depth; children: ReactNode }) {
  return (
    <div data-depth={depth} className={styles.layer}>
      {children}
    </div>
  );
}

type ShotProps = {
  picture: Picture;
  alt?: string;
  className?: string;
  loading?: "eager" | "lazy";
  isFirst?: boolean;
};

/** Os arquivos já estão no tamanho certo: nada de passar pelo otimizador. */
function Shot({
  picture,
  alt = "",
  className,
  loading = "eager",
  isFirst,
}: ShotProps) {
  return (
    <Image
      {...picture}
      alt={alt}
      unoptimized
      loading={loading}
      fetchPriority={isFirst ? "high" : "low"}
      draggable={false}
      onLoad={decodeAhead}
      className={className}
    />
  );
}

/** Decodifica já: na hora da troca a imagem entra pronta, sem engasgo. */
function decodeAhead({ currentTarget }: SyntheticEvent<HTMLImageElement>) {
  currentTarget.decode().catch(() => {});
}

/** `nth` dá a cada peça um ritmo próprio, para não balançarem em coro. */
function placeStyle(wide: Place, tall: Place, nth = 0) {
  const [x, y, width, turn = 0] = wide;
  const [tallX, tallY, tallWidth, tallTurn = 0] = tall;
  return {
    "--wide-x": x,
    "--wide-y": y,
    "--wide-width": width,
    "--wide-turn": `${turn}deg`,
    "--tall-x": tallX,
    "--tall-y": tallY,
    "--tall-width": tallWidth,
    "--tall-turn": `${tallTurn}deg`,
    "--pace": `${(3.2 + ((nth * 0.7) % 1.8)).toFixed(1)}s`,
    "--phase": `${(-((nth * 1.7) % 4)).toFixed(1)}s`,
  } as CSSProperties;
}
