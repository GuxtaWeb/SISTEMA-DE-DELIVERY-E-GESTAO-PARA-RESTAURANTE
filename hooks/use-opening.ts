"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { OpeningShow } from "@/components/animations/opening-show";
import {
  bannerReducer,
  initialBanner,
  isWanted,
  type BannerAction,
  type BannerState,
  type Direction,
  type ImageReach,
} from "@/lib/showcase/banner-state";
import { whenIdle } from "@/lib/utils/when-idle";
import { useReducedMotion } from "./use-media-query";

/** Quanto dura a troca simples, só de opacidade. Igual ao CSS da abertura. */
const SIMPLE_SWAP_MS = 220;

/**
 * Liga o estado da abertura à cortina e ao fogo. Até eles chegarem, ou com
 * movimento reduzido, a troca é simples.
 */
export function useOpening(
  stageRef: RefObject<HTMLElement | null>,
  count: number,
  isPlaying: boolean,
) {
  const [state, dispatch] = useReducer(
    (current: BannerState, action: BannerAction) =>
      bannerReducer(current, action, count),
    initialBanner,
  );
  const [images, setImages] = useState<ImageReach>("first");
  const [hasMotion, setHasMotion] = useState(false);
  const showRef = useRef<OpeningShow>(null);
  const reducedMotion = useReducedMotion();
  const { index, leaving, direction, queued } = state;

  useEffect(() => whenIdle(() => setImages("near")), []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let isCurrent = true;
    const cancel = whenIdle(async () => {
      const { startShow } = await import("@/components/animations/opening-show");
      if (!isCurrent) return;
      showRef.current = startShow(stage, { isStill: reducedMotion });
      setHasMotion(!reducedMotion);
    });
    return () => {
      isCurrent = false;
      cancel();
      showRef.current?.dispose();
      showRef.current = null;
      setHasMotion(false);
    };
  }, [stageRef, reducedMotion]);

  useEffect(() => {
    if (hasMotion) showRef.current?.play(isPlaying);
  }, [hasMotion, isPlaying]);

  // Antes da pintura: o React já trocou o ato em cena e a cortina o cobre de
  // novo com o que saiu, sem ninguém ver.
  useLayoutEffect(() => {
    const show = reducedMotion ? null : showRef.current;
    if (leaving === null) {
      show?.rest();
      return;
    }
    const onSettled = () => {
      dispatch({ type: "settled" });
      setImages("all");
    };
    if (show) {
      show.swap({ from: leaving, to: index, direction }, onSettled);
      return;
    }
    const timer = setTimeout(onSettled, SIMPLE_SWAP_MS);
    return () => clearTimeout(timer);
  }, [leaving, index, direction, reducedMotion]);

  useEffect(() => {
    if (queued) showRef.current?.hurry();
  }, [queued]);

  const step = useCallback(
    (by: Direction) => dispatch({ type: "step", direction: by }),
    [],
  );
  const goTo = useCallback(
    (act: number) => dispatch({ type: "goTo", index: act }),
    [],
  );

  return {
    index,
    leaving,
    hasMoved: state !== initialBanner,
    hasMotion,
    reducedMotion,
    isWanted: (act: number) => isWanted(act, state, images, count),
    step,
    goTo,
  };
}
