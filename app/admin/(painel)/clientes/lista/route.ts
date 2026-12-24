import { unstable_rethrow } from "next/navigation";
import type { NextRequest } from "next/server";
import { customerQuerySchema } from "@/lib/validations/customers";
import { requireAdmin } from "@/services/auth";
import { readCustomers } from "@/services/panel-customers";

const HEADERS = { "Cache-Control": "private, no-store" };

/**
 * A busca de clientes. Rota com POST, e não Server Action: em desenvolvimento o
 * Next registra os argumentos da ação, e a busca é nome ou telefone.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body: unknown = await request.json().catch(() => null);
    const query = customerQuerySchema.safeParse(body);
    if (!query.success) {
      return new Response(null, { status: 400, headers: HEADERS });
    }
    const { busca, pagina } = query.data;
    const answer = await readCustomers({ search: busca, page: pagina });

    return Response.json(answer, { headers: HEADERS });
  } catch (error) {
    // O desvio de quem não é administrador é um erro do Next: segue adiante.
    unstable_rethrow(error);
    const { code } = error as { code?: string };
    console.error("Não foi possível buscar os clientes.", { code });
    return new Response(null, { status: 503, headers: HEADERS });
  }
}
