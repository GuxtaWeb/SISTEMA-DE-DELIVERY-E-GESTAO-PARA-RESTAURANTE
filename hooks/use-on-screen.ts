"use client";

import { useEffect, useState, type RefObject } from "react";

/** Falso com o elemento fora da tela ou com a aba escondida. */
export function useOnScreen(target: RefObject<Element | null>): boolean {
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(true);

  useEffect(() => {
    if (!target.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { threshold: 0.35 },
    );
    observer.observe(target.current);
    return () => observer.disconnect();
  }, [target]);

  useEffect(() => {
    const update = () => setIsTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return isInView && isTabVisible;
}
