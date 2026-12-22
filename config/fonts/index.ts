import { Figtree } from "next/font/google";
import localFont from "next/font/local";

/**
 * Voz da marca: títulos, nome e número do pedido. A fonte é japonesa e, pelo
 * Google, traria 123 recortes: 33 KB de CSS antes da primeira pintura. Aqui
 * fica só o alfabeto latino.
 */
const display = localFont({
  src: "./dela-gothic-one-latin.woff2",
  weight: "400",
  variable: "--font-dela",
});

/** Todo o resto. */
const text = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
});

export const fontVariables = `${display.variable} ${text.variable}`;
