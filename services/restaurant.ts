import { unstable_rethrow } from "next/navigation";
import type { Picture } from "@/types/catalog";
import type { Brand, BrandLogo, Restaurant } from "@/types/restaurant";
import { readLogoLook } from "./brand-logo";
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
  return { name, description, logo: logo && (await lookAt(logo)) };
}

/** Logotipo que não abre não derruba a loja: fica o símbolo com o nome. */
async function lookAt(picture: Picture): Promise<BrandLogo | null> {
  try {
    const look = await readLogoLook(picture.src);
    return look && { ...picture, ...look };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Não foi possível ler o logotipo.", error);
    return null;
  }
}
