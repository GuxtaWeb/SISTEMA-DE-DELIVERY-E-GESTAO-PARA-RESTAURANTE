"use client";

import {
  AnimatePresence,
  domMax,
  LazyMotion,
  m,
  MotionConfig,
} from "motion/react";
import type { CartLine } from "@/types/cart";
import { CartLineRow } from "./cart-line-row";

type Props = { lines: CartLine[]; onLeave?: () => void };

/** Os itens. Quem sai escorrega para o lado, e os de baixo sobem no lugar. */
export function CartLineList({ lines, onLeave }: Props) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
        <ul>
          <AnimatePresence initial={false} mode="popLayout">
            {lines.map((line) => (
              <m.li
                key={line.key}
                layout="position"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 72 }}
                className="border-b border-dashed border-foreground/25 last:border-0"
              >
                <CartLineRow line={line} onLeave={onLeave} />
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      </MotionConfig>
    </LazyMotion>
  );
}
