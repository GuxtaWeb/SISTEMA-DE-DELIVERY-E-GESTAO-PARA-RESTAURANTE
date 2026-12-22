"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  bannerReducer,
  initialBanner,
  seatOf,
  type BannerAction,
  type BannerState,
} from "@/lib/showcase/banner-state";
import { whenIdle } from "@/lib/utils/when-idle";
import { useReducedMotion } from "./use-media-query";

/** Só o tipo: o módulo, com o GSAP dentro, chega depois da primeira pintura. */
type Animation = typeof import("@/components/animations/swap-scene");
type Timeline = ReturnType<Animation["swapScene"]>;

/** Quanto dura a troca simples, só de opacidade. Igual ao CSS do banner. */
const SIMPLE_SWAP_MS = 220;

/** Com alguém esperando na fila, a cena em curso corre. */
const HURRY = 1.7;

/**
 * Liga o estado do banner à animação. Até o GSAP chegar, ou com movimento
 * reduzido, a troca é simples.
 */
export function useBanner(count: number) {
  const [state, dispatch] = useReducer(
    (current: BannerState, action: BannerAction) =>
      bannerReducer(current, action, count),
    initialBanner,
  );
  /** Quais imagens buscar: as do primeiro, as dos vizinhos dele ou todas. */
  const [images, setImages] = useState<"first" | "near" | "all">("first");
  const [hasMotion, setHasMotion] = useState(false);
  const stageRef = useRef<HTMLElement>(null);
  const animationRef = useRef<Animation>(null);
  const timelineRef = useRef<Timeline>(null);
  const reducedMotion = useReducedMotion();
  const { index, leaving, direction, queued } = state;

  useEffect(() => whenIdle(() => setImages("near")), []);

  useEffect(() => {
    if (reducedMotion) return;
    const stage = stageRef.current;
    if (!stage) return;
    let isCurrent = true;
    const cancel = whenIdle(async () => {
      const animation = await import("@/components/animations/swap-scene");
      if (!isCurrent) return;
      animation.prepare(stage);
      animationRef.current = animation;
      setHasMotion(true);
    });
    return () => {
      isCurrent = false;
      cancel();
      timelineRef.current?.kill();
      animationRef.current?.release(stage);
      animationRef.current = null;
      setHasMotion(false);
    };
  }, [reducedMotion]);

  // Antes da pintura: o React já pôs tudo no lugar final e a animação
  // devolve cada peça ao ponto de partida sem ninguém ver.
  useLayoutEffect(() => {
    if (leaving === null) return;
    const onSettled = () => dispatch({ type: "settled" });
    const onRest = () => setImages("all");
    const animation = animationRef.current;

    if (stageRef.current && animation) {
      // A anterior pode ainda estar assentando as peças mais leves.
      timelineRef.current?.kill();
      timelineRef.current = animation.swapScene(
        stageRef.current,
        { from: leaving, to: index, direction },
        { onSettled, onRest },
      );
      return;
    }
    const timer = setTimeout(() => {
      onSettled();
      onRest();
    }, SIMPLE_SWAP_MS);
    return () => clearTimeout(timer);
  }, [leaving, index, direction]);

  useEffect(() => {
    if (queued) timelineRef.current?.timeScale(HURRY);
  }, [queued]);

  const step = useCallback(
    (by: 1 | -1) => dispatch({ type: "step", direction: by }),
    [],
  );
  const goTo = useCallback(
    (slide: number) => dispatch({ type: "goTo", index: slide }),
    [],
  );

  return {
    stageRef,
    index,
    isMoving: leaving !== null,
    hasMoved: state !== initialBanner,
    hasMotion,
    reducedMotion,
    isWanted: (slide: number) =>
      slide === 0 ||
      slide === index ||
      images === "all" ||
      (images === "near" && seatOf(slide, 0, count) !== "away"),
    step,
    goTo,
  };
}
