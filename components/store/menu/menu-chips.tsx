"use client";

import { Check } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { MenuTopic } from "./menu-topics";

type Props = {
  categories: MenuTopic[];
  /** Slug da categoria escolhida, ou null para todas. */
  active: string | null;
  onChange: (category: string | null) => void;
};

/** Uma categoria por vez. A escolhida acende na cor da cena dela. */
export function MenuChips({ categories, active, onChange }: Props) {
  const rail = useRef<HTMLDivElement>(null);

  // Traz para o meio a que foi escolhida por link, fora da vista.
  useEffect(() => {
    const chip = rail.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!rail.current || !chip) return;
    const center = chip.offsetLeft + chip.offsetWidth / 2;
    rail.current.scrollTo({
      left: center - rail.current.offsetWidth / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [active]);

  // O scroll-px grande é para o Tab: o navegador não rola até quem já
  // aparece em parte, a menos que essa parte fique fora da área de rolagem.
  return (
    <div
      ref={rail}
      data-scroll
      role="group"
      aria-label="Categorias"
      className="relative flex scroll-px-[45%] gap-2 overflow-x-auto px-5 py-2.5 scrollbar-none sm:px-8 lg:px-0"
    >
      <Chip isOn={active === null} onClick={() => onChange(null)}>
        Tudo
      </Chip>
      {categories.map(({ key, title, sceneId }) => (
        <button
          key={key}
          type="button"
          aria-pressed={active === key}
          onClick={() => onChange(key)}
          style={sceneStyle(scenes[sceneId].palette)}
          className="group flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-input pr-4.5 pl-3.5 text-[0.95rem] font-semibold transition-[background-color,border-color,color,scale] duration-240 hover:bg-muted active:scale-97 aria-pressed:border-transparent aria-pressed:bg-scene-backdrop aria-pressed:text-scene-ink"
        >
          <span
            aria-hidden="true"
            className="size-3 rounded-full bg-scene-backdrop transition-colors duration-240 group-aria-pressed:bg-scene-glow"
          />
          {title}
        </button>
      ))}
    </div>
  );
}

type ChipProps = { isOn: boolean; onClick: () => void; children: ReactNode };

function Chip({ isOn, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onClick}
      className="flex h-12 shrink-0 cursor-pointer items-center rounded-full border border-input px-5 text-[0.95rem] font-semibold transition-[background-color,border-color,color,scale] duration-240 hover:bg-muted active:scale-97 aria-pressed:border-transparent aria-pressed:bg-foreground aria-pressed:text-background"
    >
      {children}
    </button>
  );
}

/** Liga e desliga, com a marca de quem está ligado. */
export function ToggleChip({ isOn, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onClick}
      className="group flex h-12 cursor-pointer items-center gap-2 rounded-lg text-sm font-semibold sm:text-[0.95rem]"
    >
      <span
        aria-hidden="true"
        className="grid size-5.5 place-items-center rounded-[0.4rem] border-2 border-input text-transparent transition-colors duration-120 group-aria-pressed:border-primary group-aria-pressed:bg-primary group-aria-pressed:text-primary-foreground"
      >
        {/* Com contraste forçado o texto transparente aparece. */}
        <Check
          className="size-4 opacity-0 group-aria-pressed:opacity-100"
          strokeWidth={3}
        />
      </span>
      {children}
    </button>
  );
}
