import { useId } from "react";
import styles from "./copper-pot.module.css";

type Stop = [offset: number, color: string, opacity?: number];

const BODY =
  "M84 132C88 250 128 344 196 384Q320 410 444 384C512 344 552 250 556 132Z";
const LEFT_HANDLE = "M96 175C38 160 25 230 104 234";
const RIGHT_HANDLE = "M544 175C602 160 615 230 536 234";

const COPPER: Stop[] = [
  [0, "#4A1B0B"],
  [0.1, "#A44A22"],
  [0.24, "#F6B98C"],
  [0.34, "#D67F4A"],
  [0.55, "#9C4520"],
  [0.72, "#C26634"],
  [0.85, "#EFA676"],
  [0.94, "#8A3B19"],
  [1, "#3E1508"],
];

const RIM: Stop[] = [
  [0, "#7A3215"],
  [0.22, "#FFD9B8"],
  [0.45, "#C96F3C"],
  [0.78, "#FFC9A0"],
  [1, "#6B2A11"],
];

/** Escurece a base, onde a luz não chega. */
const FALLOFF: Stop[] = [
  [0, "#2A0A02", 0.34],
  [0.22, "#2A0A02", 0],
  [0.55, "#6B2205", 0.16],
  [0.8, "#4A1503", 0.62],
  [1, "#1E0602", 0.9],
];

/** O metal reflete a parede da cena nas laterais. */
const REFLECTION: Stop[] = [
  [0, "var(--scene-backdrop, #6E1E0A)", 0.6],
  [0.16, "var(--scene-backdrop, #6E1E0A)", 0],
  [0.86, "var(--scene-backdrop, #6E1E0A)", 0],
  [1, "var(--scene-backdrop, #6E1E0A)", 0.6],
];

const INNER_WALL: Stop[] = [
  [0, "#C2703F"],
  [0.5, "#6A2A10"],
  [1, "#3A1306"],
];

const FOOD: Stop[] = [
  [0, "var(--food-light, #FFB65C)"],
  [0.42, "var(--food-base, #E2521B)"],
  [1, "var(--food-dark, #8E1F06)"],
];

const HAMMER_MARK: Stop[] = [
  [0, "#FFE2C6", 0.5],
  [0.5, "#FFE2C6", 0],
  [1, "#2A0A02", 0.42],
];

/** Sombra tingida pelo piso: preto puro suja as cenas claras. */
const SHADOW_COLOR = "color-mix(in oklab, var(--scene-stage, #170B07) 38%, #000)";
const SHADOW: Stop[] = [
  [0, SHADOW_COLOR, 0.72],
  [0.55, SHADOW_COLOR, 0.4],
  [1, SHADOW_COLOR, 0],
];

const BUBBLES = [
  [180, 152, 7],
  [446, 140, 8],
  [470, 156, 5],
  [392, 166, 5],
  [158, 142, 4],
];

/**
 * O tacho de cobre, objeto fixo da marca. A comida e os reflexos usam as
 * variáveis da cena em volta. Também ocupa o lugar de uma foto que faltar.
 */
export function CopperPot({ className }: { className?: string }) {
  const id = useId();
  const ref = (name: string) => `url(#${id}${name})`;

  return (
    <svg
      viewBox="0 0 640 430"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}copper`}>
          <Stops values={COPPER} />
        </linearGradient>
        <linearGradient id={`${id}rim`}>
          <Stops values={RIM} />
        </linearGradient>
        <linearGradient id={`${id}reflection`}>
          <Stops values={REFLECTION} />
        </linearGradient>
        <linearGradient id={`${id}falloff`} x2="0" y2="1">
          <Stops values={FALLOFF} />
        </linearGradient>
        <linearGradient id={`${id}inner`} x2="0" y2="1">
          <Stops values={INNER_WALL} />
        </linearGradient>
        <radialGradient id={`${id}food`} cx=".36" cy=".3" r=".8">
          <Stops values={FOOD} />
        </radialGradient>
        <radialGradient id={`${id}mark`} cx=".38" cy=".3" r=".75">
          <Stops values={HAMMER_MARK} />
        </radialGradient>
        <radialGradient id={`${id}shadow`}>
          <Stops values={SHADOW} />
        </radialGradient>
        <pattern
          id={`${id}hammered`}
          width="46"
          height="38"
          patternUnits="userSpaceOnUse"
        >
          <ellipse cx="11.5" cy="9.5" rx="12" ry="10" fill={ref("mark")} />
          <ellipse cx="34.5" cy="28.5" rx="12" ry="10" fill={ref("mark")} />
        </pattern>
        <clipPath id={`${id}mouth`}>
          <ellipse cx="320" cy="132" rx="222" ry="42" />
        </clipPath>
      </defs>

      <ellipse cx="320" cy="396" rx="262" ry="30" fill={ref("shadow")} />

      <g fill="none" strokeLinecap="round">
        <path d={LEFT_HANDLE} stroke="#3E1508" strokeWidth="25" />
        <path d={LEFT_HANDLE} stroke={ref("rim")} strokeWidth="17" />
        <path d={RIGHT_HANDLE} stroke="#3E1508" strokeWidth="25" />
        <path d={RIGHT_HANDLE} stroke={ref("rim")} strokeWidth="17" />
      </g>

      <path d={BODY} fill={ref("copper")} />
      <path d={BODY} fill={ref("hammered")} opacity=".55" />
      <path d={BODY} fill={ref("reflection")} />
      <path d={BODY} fill={ref("falloff")} />

      <ellipse cx="320" cy="132" rx="238" ry="51" fill={ref("rim")} />
      <ellipse cx="320" cy="132" rx="222" ry="42" fill={ref("inner")} />

      <g clipPath={ref("mouth")}>
        <ellipse cx="320" cy="149" rx="216" ry="40" fill={ref("food")} />
        <g fill="var(--food-light, #FFB65C)">
          <path
            className={styles.swirl}
            d="M214 158c-6-22 44-36 104-36 66 0 112 12 112 28 0 14-38 22-78 22-36 0-62-7-62-16 0-8 18-13 38-13"
            fill="none"
            stroke="var(--food-light, #FFB65C)"
            strokeWidth="9"
            strokeLinecap="round"
            opacity=".85"
          />
          {BUBBLES.map(([x, y, radius]) => (
            <ellipse
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              rx={radius}
              ry={radius * 0.45}
              opacity=".8"
            />
          ))}
        </g>
        <ellipse
          cx="226"
          cy="133"
          rx="52"
          ry="7"
          fill="#fff"
          opacity=".28"
          transform="rotate(-9 226 133)"
        />
      </g>
    </svg>
  );
}

function Stops({ values }: { values: Stop[] }) {
  return values.map(([offset, color, opacity]) => (
    <stop
      key={offset}
      offset={offset}
      stopColor={color}
      stopOpacity={opacity}
      className="transition-[stop-color] duration-(--scene-duration)"
    />
  ));
}
