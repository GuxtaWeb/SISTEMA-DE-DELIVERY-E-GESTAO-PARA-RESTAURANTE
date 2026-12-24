import { cacheLife } from "next/cache";
import { contentType, drawShareImage } from "@/lib/share-image/share-image";
import { getBrand } from "@/services/restaurant";

export { contentType, size } from "@/lib/share-image/share-image";
export const alt = "Um tacho de cobre e o nome do restaurante";

/** O que aparece quando alguém manda o link da loja no WhatsApp. */
export default async function ShareImage() {
  const image = await drawStoreImage((await getBrand()).name);
  return new Response(image, { headers: { "Content-Type": contentType } });
}

/** O nome faz parte da chave: mudou o nome, desenha de novo. */
async function drawStoreImage(name: string) {
  "use cache";
  cacheLife("max");

  return drawShareImage({ photo: null, sceneId: "brasa", name });
}
