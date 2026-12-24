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

  const { name, logo } = await getBrand();
  const photo = product.image?.src ?? null;
  const dish = { photo, sceneId: product.sceneId, name };
  // Só a imagem sem foto leva a marca. Logotipo que não abre fica de fora.
  const image = await drawDishImage({
    ...dish,
    logo: photo ? null : logo,
  }).catch((error) => {
    if (photo || !logo) throw error;
    return drawDishImage({ ...dish, logo: null });
  });
  return new Response(image, { headers: { "Content-Type": contentType } });
}

/**
 * Guardada pela foto, pela cena e pela marca: mudou um deles, desenha de novo. Se a foto
 * falhar, o erro sai daqui e nada é guardado.
 */
async function drawDishImage(props: Parameters<typeof drawShareImage>[0]) {
  "use cache";
  cacheLife("max");

  return drawShareImage(props);
}
