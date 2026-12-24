import { cacheLife } from "next/cache";
import { contentType, drawShareImage } from "@/lib/share-image/share-image";
import { getBrand } from "@/services/restaurant";
import type { BrandLogo } from "@/types/restaurant";

export { contentType, size } from "@/lib/share-image/share-image";
export const alt = "Um tacho de cobre e o nome do restaurante";

/** O que aparece quando alguém manda o link da loja no WhatsApp. */
export default async function ShareImage() {
  const { name, logo } = await getBrand();
  // Logotipo que não abre: sai com o símbolo, e o erro não é guardado.
  const image = await drawStoreImage(name, logo).catch((error) => {
    if (!logo) throw error;
    return drawStoreImage(name, null);
  });
  return new Response(image, { headers: { "Content-Type": contentType } });
}

/** O nome e o logotipo fazem parte da chave: mudou um, desenha de novo. */
async function drawStoreImage(name: string, logo: BrandLogo | null) {
  "use cache";
  cacheLife("max");

  return drawShareImage({ photo: null, sceneId: "brasa", name, logo });
}
