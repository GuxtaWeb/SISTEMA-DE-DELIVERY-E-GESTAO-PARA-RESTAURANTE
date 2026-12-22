import type { Restaurant } from "@/types/restaurant";
import { demoRestaurant } from "./demo/restaurant";

/** Horário, entrega e pagamento. Na Fase 3 vem das Configurações do painel. */
export async function getRestaurant(): Promise<Restaurant> {
  return demoRestaurant;
}
