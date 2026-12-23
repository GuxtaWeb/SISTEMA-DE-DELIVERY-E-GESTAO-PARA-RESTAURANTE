import { readOrder } from "../read-order";

const headers = { "Cache-Control": "private, no-store" };

/**
 * O pedido deste instante, para a página se atualizar. Uma rota, e não
 * `router.refresh()`: sem rede ou sem banco, a tela guarda o que já tinha.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/pedido/[id]/agora">,
) {
  const { id } = await params;
  try {
    const order = await readOrder(id);
    return order
      ? Response.json(order, { headers })
      : new Response(null, { status: 404, headers });
  } catch (error) {
    // A mensagem da leitura traz só o código do erro, sem o do link.
    console.error("Não deu para atualizar o pedido.", (error as Error).message);
    return new Response(null, { status: 503, headers });
  }
}
