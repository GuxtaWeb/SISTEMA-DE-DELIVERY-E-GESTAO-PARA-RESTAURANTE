import { cacheLife } from "next/cache";
import { brand } from "@/config/brand";
import { contentType, drawShareImage } from "@/lib/share-image/share-image";

export { contentType, size } from "@/lib/share-image/share-image";
export const alt = `Um tacho de cobre e a marca ${brand.name}`;

/** O que aparece quando alguém manda o link da loja no WhatsApp. */
export default async function ShareImage() {
  const image = await drawStoreImage();
  return new Response(image, { headers: { "Content-Type": contentType } });
}

async function drawStoreImage() {
  "use cache";
  cacheLife("max");

  return drawShareImage({ photo: null, sceneId: "brasa" });
}
