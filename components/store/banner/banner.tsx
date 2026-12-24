"use client";

import {
  useEffect,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Stage } from "@/components/store/stage";
import { useBanner } from "@/hooks/use-banner";
import { useOnScreen } from "@/hooks/use-on-screen";
import { useSwipe } from "@/hooks/use-swipe";
import { scenes } from "@/lib/scenes/scenes";
import { whenIdle } from "@/lib/utils/when-idle";
import type { Slide } from "@/types/showcase";
import { BannerControls } from "./banner-controls";
import { BannerCopy } from "./banner-copy";
import { BannerScenery, FLASH } from "./banner-scenery";
import styles from "./banner.module.css";

type Props = {
  slides: Slide[];
  header?: ReactNode;
  /** A altura do palco: na loja é a da tela; a prévia do painel usa a da caixa. */
  heightClass?: string;
};

/** Banner da loja: um prato por cena, com explosão de ingredientes na troca. */
export function Banner({
  slides,
  header,
  heightClass = "h-[calc(100svh-var(--notice))] min-h-152",
}: Props) {
  const banner = useBanner(slides.length);
  const { stageRef, index, step } = banner;
  const isOnScreen = useOnScreen(stageRef);
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const swipe = useSwipe({
    onSwipe: step,
    onDrag: (amount) => lookAt(amount * 2.4, 0),
  });

  // Migalhas só existem durante a troca: aqui elas já ficam guardadas.
  useEffect(
    () =>
      whenIdle(() => {
        const pictures = [FLASH, ...slides.flatMap((s) => s.particles)];
        new Set(pictures.map(({ src }) => src)).forEach((src) => {
          new Image().src = src;
        });
      }),
    [slides],
  );

  const canAutoplay = !banner.reducedMotion && slides.length > 1;

  /** Um leve paralaxe: as peças da frente andam mais que as do fundo. */
  function lookAt(x: number, y: number) {
    stageRef.current?.style.setProperty("--look-x", x.toFixed(3));
    stageRef.current?.style.setProperty("--look-y", y.toFixed(3));
  }

  function followMouse(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || banner.reducedMotion) return;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    lookAt(event.clientX / width - 0.5, event.clientY / height - 0.5);
  }

  function stepWithArrows(event: KeyboardEvent) {
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  }

  return (
    <Stage
      ref={stageRef}
      aria-roledescription="carrossel"
      aria-label="Pratos em destaque"
      layers={slides.map(({ id, sceneId }) => ({
        key: id,
        palette: scenes[sceneId].palette,
      }))}
      activeKey={slides[index].id}
      className={`${styles.banner} ${heightClass}`}
      data-intro={!banner.hasMoved || undefined}
      data-motion={banner.hasMotion ? "full" : "simple"}
      data-still={!isOnScreen || isPausedByUser || undefined}
      header={header}
      scenery={
        <BannerScenery
          slides={slides}
          index={index}
          isWanted={banner.isWanted}
          hasBurst={banner.hasMotion && banner.isMoving}
        />
      }
      onKeyDown={stepWithArrows}
      {...swipe}
      onPointerMove={(event) => {
        swipe.onPointerMove(event);
        followMouse(event);
      }}
    >
      <div
        className={styles.copies}
        onPointerEnter={() => setIsReading(true)}
        onPointerLeave={() => setIsReading(false)}
        onFocus={() => setIsReading(true)}
        onBlur={() => setIsReading(false)}
      >
        {slides.map((slide, order) => (
          <BannerCopy
            key={slide.id}
            slide={slide}
            position={`${order + 1} de ${slides.length}`}
            isActive={order === index}
          />
        ))}
      </div>
      {slides.length > 1 && (
        <BannerControls
          slides={slides}
          index={index}
          autoplay={
            !canAutoplay
              ? "off"
              : isOnScreen && !isPausedByUser && !isReading
                ? "running"
                : "paused"
          }
          isPausedByUser={isPausedByUser}
          onStep={step}
          onGoTo={banner.goTo}
          onToggleAutoplay={() => setIsPausedByUser((paused) => !paused)}
          onTimeUp={() => step(1)}
        />
      )}
    </Stage>
  );
}
