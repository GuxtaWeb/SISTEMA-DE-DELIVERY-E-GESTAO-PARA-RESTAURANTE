import { connection } from "next/server";
import { getCatalogNow } from "@/services/catalog";

/**
 * O cardápio deste instante. `/api/catalogo` é página pronta e pode estar até
 * 1 hora mais velha que a do prato: o carrinho só tira um item depois de
 * conferir aqui.
 */
export async function GET() {
  await connection();
  return Response.json(await getCatalogNow(), {
    headers: { "Cache-Control": "no-store" },
  });
}
