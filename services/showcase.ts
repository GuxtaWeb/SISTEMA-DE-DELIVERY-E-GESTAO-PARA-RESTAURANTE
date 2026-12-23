import type { Slide } from "@/types/showcase";
import { readShowcase } from "./db/showcase";
import { demoShowcase } from "./demo/showcase";
import { getSource } from "./source";

/** Slides do banner, na ordem em que aparecem. */
export async function getShowcase(): Promise<Slide[]> {
  const source = getSource();
  return source ? readShowcase(source) : demoShowcase;
}
