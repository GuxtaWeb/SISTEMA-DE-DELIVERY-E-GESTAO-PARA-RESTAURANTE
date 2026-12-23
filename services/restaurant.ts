import type { Restaurant } from "@/types/restaurant";
import { readRestaurant } from "./db/restaurant";
import { demoRestaurant } from "./demo/restaurant";
import { getSource } from "./source";

/** Horário, entrega e pagamento, como estão nas Configurações. */
export async function getRestaurant(): Promise<Restaurant> {
  const source = getSource();
  return source ? readRestaurant(source) : demoRestaurant;
}
