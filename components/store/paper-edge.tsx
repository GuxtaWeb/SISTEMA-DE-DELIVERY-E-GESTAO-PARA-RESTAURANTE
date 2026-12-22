import styles from "./paper-edge.module.css";

type Props = {
  /** De que lado do papel os dentes ficam. */
  side: "top" | "bottom";
  /** A cor do papel, em `text-*`. */
  className: string;
};

/** Os dentes de um papel picotado. Fica por cima do que vem antes ou depois. */
export function PaperEdge({ side, className }: Props) {
  return (
    <div
      aria-hidden="true"
      data-side={side}
      className={`${styles.edge} relative z-10 ${side === "top" ? "-mt-[0.5625rem]" : "-mb-[0.5625rem]"} ${className}`}
    />
  );
}
