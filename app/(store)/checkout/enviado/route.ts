import { z } from "zod";
import { findOrder } from "@/services/orders";
import { readItems } from "../read-items";

const headers = { "Cache-Control": "private, no-store" };
const answer = (status: number) => new Response(null, { status, headers });

const bodySchema = z.object({ key: z.guid() });

/**
 * O envio que ficou sem resposta virou pedido? A chave vem no corpo, e não no endereço,
 * porque endereços vão para os registros. É rota, e não Server Action: as ações entram em
 * fila, e esta consulta seguraria um envio.
 */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer(400);
  try {
    const token = await findOrder(body.data.key);
    if (!token) return answer(404);
    return Response.json({ token, items: await readItems(token) }, { headers });
  } catch (error) {
    // A mensagem traz só o código do erro.
    console.error((error as Error).message);
    return answer(503);
  }
}
