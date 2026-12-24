import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/session";

const LOGIN = "/admin/login";
const CACHE_HEADERS = ["cache-control", "expires", "pragma"];

/**
 * Renova a sessão e poupa a viagem de quem não entrou. Não é a tranca: cada
 * página e ação do painel confere o papel por si, e o banco tem a RLS.
 */
export async function proxy(request: NextRequest) {
  // A entrada é pronta e igual para todos: não pode sair com Set-Cookie.
  if (request.nextUrl.pathname === LOGIN) return NextResponse.next();

  const { response, isSignedOut } = await updateSession(request);
  if (!isSignedOut) return response;
  // POST é Server Action: desviar quebraria a resposta que ela mesma dá. E o
  // Set-Cookie faria o Next redesenhar o painel, que desviaria por cima do que
  // foi digitado. Ela já recebe a sessão limpa; a próxima visita limpa o cookie.
  if (!["GET", "HEAD"].includes(request.method)) {
    return NextResponse.next({ request });
  }

  const redirect = NextResponse.redirect(new URL(LOGIN, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  for (const name of CACHE_HEADERS) {
    const value = response.headers.get(name);
    if (value) redirect.headers.set(name, value);
  }
  return redirect;
}

export const config = { matcher: ["/admin/:path*"] };
