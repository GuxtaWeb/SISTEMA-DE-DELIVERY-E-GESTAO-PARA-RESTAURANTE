import { useId, type CSSProperties } from "react";
import styles from "./steam.module.css";

const LEFT_CURL = "M30 196C-4 158 62 134 32 92S6 38 34 6";
const RIGHT_CURL = "M30 196C64 158 -2 134 28 92S54 38 26 6";

/** Tempos sem múltiplo comum, para o olho não perceber a repetição. */
const WISPS = [
  {
    path: LEFT_CURL,
    left: "14%",
    drift: "-30%",
    duration: "7.3s",
    delay: "-2.4s",
  },
  {
    path: RIGHT_CURL,
    left: "38%",
    drift: "12%",
    duration: "9.1s",
    delay: "-7.2s",
  },
  {
    path: LEFT_CURL,
    left: "62%",
    drift: "36%",
    duration: "8.2s",
    delay: "-4.6s",
  },
];

export function Steam({ className }: { className: string }) {
  const id = useId();

  return (
    <div aria-hidden="true" className={`${styles.steam} ${className}`}>
      {WISPS.map(({ path, left, drift, duration, delay }) => (
        <svg
          key={left}
          viewBox="0 0 60 200"
          preserveAspectRatio="none"
          className={styles.wisp}
          style={
            {
              "--left": left,
              "--drift": drift,
              "--duration": duration,
              "--delay": delay,
            } as CSSProperties
          }
        >
          <defs>
            <linearGradient
              id={`${id}${left}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="0"
              y1="0"
              y2="200"
            >
              <stop offset="0" stopColor="currentColor" stopOpacity="0" />
              <stop offset=".45" stopColor="currentColor" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d={path}
            fill="none"
            stroke={`url(#${id}${left})`}
            strokeWidth="17"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </div>
  );
}
