"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useOnScreen } from "@/hooks/use-on-screen";
import { useOpening } from "@/hooks/use-opening";
import { useSwipe } from "@/hooks/use-swipe";
import { acts } from "@/lib/opening/acts";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import { ActBehind, ActInFront } from "./opening-act";
import { OpeningControls } from "./opening-controls";
import styles from "./opening.module.css";

type Props = {
  header?: ReactNode;
  /** O que fica embaixo, no centro: o convite ao cardápio. */
  children?: ReactNode;
};

const ignoreDrag = () => {};

/** O fogo é o mesmo nos quatro atos, e o botão acompanha o fogo. */
const { accent, accentInk } = scenes.brasa.palette;
const buttonColors = { accent, accentInk };

/**
 * A abertura da loja quando não há banner cadastrado: um hambúrguer por ato,
 * no meio do fogo, com uma cortina em chamas na troca.
 */
export function Opening({ header, children }: Props) {
  const stageRef = useRef<HTMLElement>(null);
  const isOnScreen = useOnScreen(stageRef);
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const isPlaying = isOnScreen && !isPausedByUser;
  const opening = useOpening(stageRef, acts.length, isPlaying);
  const { index, leaving, step } = opening;
  const swipe = useSwipe({ onSwipe: step, onDrag: ignoreDrag });

  const stateOf = (order: number) =>
    order === index ? "active" : order === leaving ? "leaving" : "away";

  function stepWithArrows(event: KeyboardEvent) {
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  }

  return (
    <section
      ref={stageRef}
      aria-roledescription="carrossel"
      aria-label="Destaques da casa"
      className={`${styles.stage} h-[calc(100svh-var(--notice))] min-h-152`}
      style={sceneStyle({
        ...scenes[acts[index].sceneId].palette,
        ...buttonColors,
      })}
      data-intro={!opening.hasMoved || undefined}
      data-motion={opening.hasMotion ? "full" : "simple"}
      data-still={!isPlaying || undefined}
      onKeyDown={stepWithArrows}
      {...swipe}
    >
      <div className={styles.set}>
        <div aria-hidden className={styles.plane}>
          {acts.map((act, order) => (
            <ActBehind
              key={act.id}
              act={act}
              order={order}
              state={stateOf(order)}
            />
          ))}
        </div>
        <div aria-hidden className={styles.embers} />
        <div aria-hidden data-fire="back" className={styles.fire} />
        <div className={styles.plane}>
          {acts.map((act, order) => (
            <ActInFront
              key={act.id}
              act={act}
              order={order}
              state={stateOf(order)}
              position={`${order + 1} de ${acts.length}`}
              isWanted={opening.isWanted(order)}
            />
          ))}
        </div>
        <div aria-hidden data-fire="front" className={styles.fire} />
        <div aria-hidden className={styles.lens} />

        {header && <div className={styles.header}>{header}</div>}
        <OpeningControls
          acts={acts}
          index={index}
          autoplay={
            opening.reducedMotion
              ? "off"
              : isPlaying && !isReading
                ? "running"
                : "paused"
          }
          isPausedByUser={isPausedByUser}
          onStep={step}
          onGoTo={opening.goTo}
          onToggleAutoplay={() => setIsPausedByUser((paused) => !paused)}
          onTimeUp={() => step(1)}
        />
        <div
          className={styles.invite}
          onPointerEnter={() => setIsReading(true)}
          onPointerLeave={() => setIsReading(false)}
          onFocus={() => setIsReading(true)}
          onBlur={() => setIsReading(false)}
        >
          {children}
          <p className={styles.note}>Imagens ilustrativas</p>
        </div>
      </div>
    </section>
  );
}
