import type { Brand, Restaurant } from "@/types/restaurant";
import { readRestaurant } from "./db/restaurant";
import { demoRestaurant } from "./demo/restaurant";
import { getSource } from "./source";

/** Horário, entrega e pagamento, como estão nas Configurações. */
export async function getRestaurant(): Promise<Restaurant> {
  const source = getSource();
  return source ? readRestaurant(source) : demoRestaurant;
}

/** Nome, descrição e logotipo, do mesmo cache das Configurações. */
export async function getBrand(): Promise<Brand> {
  const { name, description, logo } = await getRestaurant();
  return { name, description, logo };
}
