"use client";

import { useRef, type PointerEvent } from "react";

/** Distância, em pixels, que transforma um toque em arrasto. */
const THRESHOLD = 44;

type Options = {
  /** 1 é o próximo: o dedo puxou para a esquerda. */
  onSwipe: (direction: 1 | -1) => void;
  /** De -1 a 1 enquanto o dedo arrasta; 0 quando solta. */
  onDrag: (amount: number) => void;
};

/** Arrastar com o dedo ou com o mouse. Exige `touch-action: pan-y` no elemento. */
export function useSwipe({ onSwipe, onDrag }: Options) {
  const start = useRef<{ x: number; y: number } | null>(null);

  function stop() {
    start.current = null;
    onDrag(0);
  }

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      // Com o mouse, arrastar um link ou botão é outra coisa.
      const target = event.target as Element;
      const isOnControl = target.closest("a, button") !== null;
      if (event.pointerType === "mouse" && isOnControl) return;
      start.current = { x: event.clientX, y: event.clientY };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!start.current) return;
      const moved = event.clientX - start.current.x;
      onDrag(moved / event.currentTarget.clientWidth);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (!start.current) return;
      const x = event.clientX - start.current.x;
      const y = event.clientY - start.current.y;
      stop();
      if (Math.abs(x) > THRESHOLD && Math.abs(x) > Math.abs(y)) {
        onSwipe(x < 0 ? 1 : -1);
      }
    },
    onPointerCancel: stop,
  };
}
