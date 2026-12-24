import Image from "next/image";
import { memo, type CSSProperties, type SyntheticEvent } from "react";
import { seatOf, type Seat } from "@/lib/showcase/banner-state";
import {
  slotsFor,
  SLOT_LIMIT,
  type IngredientSlot,
  type Screen,
} from "@/lib/showcase/ingredient-slots";
import type { Picture } from "@/types/catalog";
import type { Slide, SlideIngredient } from "@/types/showcase";
import styles from "./banner.module.css";

type Props = {
  slides: Slide[];
  index: number;
  /** Slides cujas imagens já podem ser buscadas. */
  isWanted: (slide: number) => boolean;
  /** Clarão e migalhas, só durante a troca. */
  hasBurst: boolean;
};

/** Pratos, ingredientes e migalhas. Decorativo: os textos dizem tudo. */
export function BannerScenery({ slides, index, isWanted, hasBurst }: Props) {
  return (
    <div aria-hidden="true" data-part="scenery" className={styles.scenery}>
      {slides.map((slide, order) => (
        <Dish
          key={slide.id}
          image={slide.image}
          seat={seatOf(order, index, slides.length)}
          isFirst={order === 0}
          isWanted={isWanted(order)}
        />
      ))}
      {slides.map((slide, order) => (
        <div
          key={slide.id}
          data-part="ingredients"
          data-active={order === index || undefined}
          className={styles.group}
        >
          <Ingredients
            items={slide.ingredients}
            isFirst={order === 0}
            isWanted={isWanted(order)}
          />
        </div>
      ))}
      {/* A chave muda a cada troca, e com ela a animação recomeça. */}
      {hasBurst && <Burst key={index} particles={slides[index].particles} />}
    </div>
  );
}

type PictureProps = {
  /** O primeiro slide vem pronto do servidor; os outros, depois. */
  isFirst: boolean;
  isWanted: boolean;
};

const Dish = memo(function Dish({
  image,
  seat,
  isFirst,
  isWanted,
}: PictureProps & { image: Picture; seat: Seat }) {
  return (
    <div
      data-part="dish"
      data-seat={seat}
      className={styles.dish}
      style={{ "--ratio": image.width / image.height } as CSSProperties}
    >
      <div className={styles.shadow} />
      <div className={styles.body}>
        {/* Miniatura: quem está ao fundo aparece fora de foco. */}
        <Image
          {...image}
          alt=""
          sizes="96px"
          data-part="soft"
          className={styles.soft}
        />
        {isWanted && (
          <Image
            {...image}
            alt=""
            sizes="(orientation: landscape) 58vh, 92vw"
            loading="eager"
            fetchPriority={isFirst ? "high" : "low"}
            onLoad={decodeAhead}
            data-part="sharp"
            className={styles.sharp}
          />
        )}
      </div>
    </div>
  );
});

const Ingredients = memo(function Ingredients({
  items,
  isFirst,
  isWanted,
}: PictureProps & { items: SlideIngredient[] }) {
  return items
    .slice(0, SLOT_LIMIT.wide)
    .map(({ image, scale = 1, rotation = 0 }, order) => (
      <div
        key={order}
        data-part="ingredient"
        className={styles.ingredient}
        style={
          {
            ...slotStyle("wide", order, rotation),
            ...slotStyle("tall", order, rotation),
            "--order": order,
            "--piece-scale": scale,
            // Balanços sem múltiplo comum, para não parecerem ensaiados.
            "--pace": `${3.7 + ((order * 1.7) % 2.6)}s`,
            "--phase": `${-1.3 * order}s`,
            "--sway": `${order % 2 ? 0.9 : -0.9}cqmin`,
          } as CSSProperties
        }
      >
        {isWanted && (
          <Image
            {...image}
            alt=""
            sizes="(orientation: landscape) 18vh, 24vw"
            loading="eager"
            fetchPriority={isFirst ? "auto" : "low"}
            onLoad={decodeAhead}
            className={styles.piece}
          />
        )}
      </div>
    ));
});

/** Decodifica com calma, para a imagem não engasgar a explosão. */
function decodeAhead({ currentTarget }: SyntheticEvent<HTMLImageElement>) {
  currentTarget.decode().catch(() => {});
}

/** A vaga nas duas telas. O CSS escolhe qual vale, sem esperar o JavaScript. */
function slotStyle(
  screen: Screen,
  order: number,
  rotation: number,
): Record<string, string | number> {
  const slot: IngredientSlot | undefined = slotsFor(screen, order + 1)[order];
  if (!slot) return { [`--${screen}-display`]: "none" };

  return {
    [`--${screen}-x`]: slot.x,
    [`--${screen}-y`]: slot.y,
    [`--${screen}-size`]: slot.size,
    [`--${screen}-tilt`]: slot.rotation + rotation,
    [`--${screen}-layer`]: slot.depth === "front" ? 5 : 1,
    "--near": slot.depth === "front" ? 2.4 : -1.1,
  };
}

export const FLASH: Picture = {
  src: "/images/particles/clarao.webp",
  width: 256,
  height: 256,
};

const PARTICLE_COUNT = 15;

/**
 * Clarão e migalhas em leque; as trajetórias estão no CSS. São imagens porque
 * um degradê novo faria a placa de vídeo parar para compilar no meio da cena.
 */
function Burst({ particles }: { particles: Picture[] }) {
  return (
    <>
      <div className={styles.burst}>
        <Image {...FLASH} alt="" unoptimized className={styles.flash} />
      </div>
      {/* Slide sem migalha cadastrada fica só com o clarão. */}
      {particles.length > 0 && (
        <div className={styles.burst}>
          {Array.from({ length: PARTICLE_COUNT }, (_, order) => (
            <Image
              key={order}
              {...particles[order % particles.length]}
              alt=""
              unoptimized
              loading="eager"
              className={styles.particle}
              style={particleStyle(order)}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** Espalha sem sorteio: a razão áurea nunca repete nem agrupa. */
function particleStyle(order: number): CSSProperties {
  const spread = (seed: number) => ((order + 1) * 0.618034 * seed) % 1;
  // Em leque de um lado a outro, e as primeiras já cobrem os dois lados.
  const angle = (0.06 + 0.88 * spread(1)) * Math.PI;

  return {
    "--throw": (Math.cos(angle) * (20 + 22 * spread(2))).toFixed(1),
    "--rise": (Math.sin(angle) * (26 + 28 * spread(3))).toFixed(1),
    "--fall": (16 + 26 * spread(5)).toFixed(1),
    "--turn": `${Math.round(720 * spread(7) - 360)}deg`,
    "--piece-scale": (0.7 + 0.9 * spread(11)).toFixed(2),
    "--lasts": `${Math.round(820 + 420 * spread(13))}ms`,
  } as CSSProperties;
}
