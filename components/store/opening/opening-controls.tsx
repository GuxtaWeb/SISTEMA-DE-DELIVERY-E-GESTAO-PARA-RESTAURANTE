import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import type { Act } from "@/lib/opening/acts";
import type { Direction } from "@/lib/showcase/banner-state";
import styles from "./opening.module.css";

type Props = {
  acts: Act[];
  index: number;
  /** Troca automática: sem ela, correndo ou em pausa. */
  autoplay: "off" | "running" | "paused";
  isPausedByUser: boolean;
  onStep: (by: Direction) => void;
  onGoTo: (act: number) => void;
  onToggleAutoplay: () => void;
  /** O pavio queimou até o fim: hora do próximo. */
  onTimeUp: () => void;
};

export function OpeningControls({
  acts,
  index,
  autoplay,
  isPausedByUser,
  onStep,
  onGoTo,
  onToggleAutoplay,
  onTimeUp,
}: Props) {
  const isTimed = autoplay !== "off" && !isPausedByUser;

  return (
    <>
      <div className={styles.tabs}>
        {acts.map(({ id, word }, order) => (
          <button
            key={id}
            type="button"
            aria-current={order === index || undefined}
            className={styles.tab}
            onClick={() => onGoTo(order)}
          >
            {word}
          </button>
        ))}
        <span
          aria-hidden
          className={styles.wick}
          style={{ "--index": index } as CSSProperties}
        >
          <span
            key={index}
            className={styles.burnt}
            data-timed={isTimed ? autoplay : undefined}
            onAnimationEnd={onTimeUp}
          />
        </span>
        <button
          type="button"
          aria-label={
            isPausedByUser ? "Retomar a animação" : "Pausar a animação"
          }
          className={`${styles.pause} ${autoplay === "off" ? "invisible" : ""}`}
          onClick={onToggleAutoplay}
        >
          {isPausedByUser ? (
            <Play className="size-4" strokeWidth={1.75} />
          ) : (
            <Pause className="size-4" strokeWidth={1.75} />
          )}
        </button>
      </div>
      <button
        type="button"
        data-side="left"
        aria-label="Hambúrguer anterior"
        className={styles.arrow}
        onClick={() => onStep(-1)}
      >
        <ArrowLeft className="size-5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        data-side="right"
        aria-label="Próximo hambúrguer"
        className={styles.arrow}
        onClick={() => onStep(1)}
      >
        <ArrowRight className="size-5" strokeWidth={1.75} />
      </button>
    </>
  );
}
