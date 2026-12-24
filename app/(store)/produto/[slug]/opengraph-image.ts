import { cacheLife } from "next/cache";
import { contentType, drawShareImage } from "@/lib/share-image/share-image";
import { getProduct } from "@/services/catalog";
import { getBrand } from "@/services/restaurant";

export { contentType, size } from "@/lib/share-image/share-image";
export { generateStaticParams } from "./params";

export const alt = "Prato do cardápio do restaurante";

type Props = { params: Promise<{ slug: string }> };

/** O que aparece quando alguém manda o link do prato no WhatsApp. */
export default async function ShareImage({ params }: Props) {
  const product = await getProduct((await params).slug);
  // Sem desenhar nada: imagem errada guardada ficaria no lugar da certa.
  if (!product) return new Response(null, { status: 404 });

  const image = await drawDishImage({
    photo: product.image?.src ?? null,
    sceneId: product.sceneId,
    name: (await getBrand()).name,
  });
  return new Response(image, { headers: { "Content-Type": contentType } });
}

/**
 * Guardada pela foto, pela cena e pelo nome: mudou um deles, desenha de novo. Se a foto
 * falhar, o erro sai daqui e nada é guardado.
 */
async function drawDishImage(props: Parameters<typeof drawShareImage>[0]) {
  "use cache";
  cacheLife("max");

  return drawShareImage(props);
}
