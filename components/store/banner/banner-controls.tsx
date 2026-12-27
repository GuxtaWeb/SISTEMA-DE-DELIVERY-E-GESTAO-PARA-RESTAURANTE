import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { Slide } from "@/types/showcase";
import styles from "./banner.module.css";

type Props = {
  slides: Slide[];
  index: number;
  /** Troca automática: sem ela, correndo ou em pausa. */
  autoplay: "off" | "running" | "paused";
  onStep: (by: 1 | -1) => void;
  onGoTo: (slide: number) => void;
  onToggleAutoplay: () => void;
  /** O traço encheu: hora do próximo. */
  onTimeUp: () => void;
  isPausedByUser: boolean;
};

export function BannerControls({
  slides,
  index,
  autoplay,
  onStep,
  onGoTo,
  onToggleAutoplay,
  onTimeUp,
  isPausedByUser,
}: Props) {
  const isTimed = autoplay !== "off" && !isPausedByUser;

  return (
    <div className={styles.controls}>
      <button
        type="button"
        data-side="left"
        aria-label="Prato anterior"
        className={styles.arrow}
        onClick={() => onStep(-1)}
      >
        <ArrowLeft className="size-5" strokeWidth={1.75} />
      </button>
      <div className={styles.dots}>
        {slides.map((slide, order) => (
          <button
            key={slide.id}
            type="button"
            aria-label={slide.title.join(" ")}
            aria-current={order === index || undefined}
            // O traço tem as cores dele no banner.module.css.
            data-own-contrast
            className={styles.dot}
            onClick={() => onGoTo(order)}
          >
            <span className={styles.track}>
              <span
                className={styles.fill}
                data-timed={isTimed ? autoplay : undefined}
                onAnimationEnd={onTimeUp}
              />
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        data-side="right"
        aria-label="Próximo prato"
        className={styles.arrow}
        onClick={() => onStep(1)}
      >
        <ArrowRight className="size-5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        aria-label={
          isPausedByUser ? "Retomar a animação" : "Pausar a animação"
        }
        className={`grid size-12 max-[19rem]:size-[44px] flex-none cursor-pointer place-items-center rounded-full ${autoplay === "off" ? "invisible" : ""}`}
        onClick={onToggleAutoplay}
      >
        {isPausedByUser ? (
          <Play className="size-4" strokeWidth={1.75} />
        ) : (
          <Pause className="size-4" strokeWidth={1.75} />
        )}
      </button>
    </div>
  );
}
