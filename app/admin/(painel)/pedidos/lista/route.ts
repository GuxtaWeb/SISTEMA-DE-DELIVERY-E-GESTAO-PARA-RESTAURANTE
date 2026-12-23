import { unstable_rethrow } from "next/navigation";
import type { NextRequest } from "next/server";
import { panelQuerySchema } from "@/lib/validations/orders";
import { requireAdmin } from "@/services/auth";
import { readPanelOrders } from "@/services/panel-orders";

const HEADERS = { "Cache-Control": "private, no-store" };

/**
 * A releitura do painel. É rota, e não Server Action: as ações entram em fila, e
 * uma consulta pendurada travaria os botões; aqui ela tem prazo.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const params = request.nextUrl.searchParams;
    const { dia, pedido } = panelQuerySchema.parse({
      dia: params.get("dia") ?? undefined,
      pedido: params.get("pedido") ?? undefined,
    });
    const answer = await readPanelOrders({ day: dia, keep: pedido });

    return Response.json(answer, { headers: HEADERS });
  } catch (error) {
    // O desvio de quem não é administrador é um erro do Next: segue adiante.
    unstable_rethrow(error);
    const { code } = error as { code?: string };
    console.error("Não foi possível reler os pedidos.", { code });
    return new Response(null, { status: 503, headers: HEADERS });
  }
}
