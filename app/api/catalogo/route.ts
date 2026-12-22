import { getCatalog } from "@/services/catalog";

/** O cardápio público em JSON, para o carrinho mostrar nomes e preços de agora. */
export async function GET() {
  return Response.json(await getCatalog());
}
