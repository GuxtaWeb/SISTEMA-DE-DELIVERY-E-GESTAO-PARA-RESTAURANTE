import type { Slide } from "@/types/showcase";
import { demoShowcase } from "./demo/showcase";

/** Slides do banner, na ordem em que aparecem. */
export async function getShowcase(): Promise<Slide[]> {
  return demoShowcase;
}
