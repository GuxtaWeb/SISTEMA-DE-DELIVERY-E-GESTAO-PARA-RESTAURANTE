const URL_NAME = "NEXT_PUBLIC_SUPABASE_URL";
const KEY_NAME = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

/**
 * Endereço e chave públicos do banco; null quando a loja ainda não tem um.
 * Nenhuma mensagem repete o valor, que pode ser uma chave no lugar errado.
 */
export function getSupabaseEnv(): {
  url: string;
  publishableKey: string;
} | null {
  // Por extenso: o Next só embute no navegador o que está escrito assim.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

  if (!url && !publishableKey) return null;
  // No navegador esta variável não existe, mas ali já é tarde: o build para aqui.
  if (process.env.VERCEL_ENV === "preview") {
    throw new Error(
      "O endereço de teste não usa o banco de verdade. Na Vercel, deixe as " +
        "variáveis do Supabase marcadas só em Production.",
    );
  }
  if (!url || !publishableKey) {
    throw new Error(`Falta preencher ${url ? KEY_NAME : URL_NAME}.`);
  }

  const address = URL.canParse(url) ? new URL(url) : null;
  const isAllowed =
    address?.protocol === "https:" ||
    (address?.protocol === "http:" && LOCAL_HOSTS.includes(address.hostname));
  if (!address || !isAllowed) {
    throw new Error(
      `${URL_NAME} precisa ser um endereço https:// (http:// só neste computador).`,
    );
  }

  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    throw new Error(
      `${KEY_NAME} precisa ser a chave publicável, que começa com sb_publishable_. ` +
        "A chave secreta não pode ir nessa variável, porque ela vai ao navegador.",
    );
  }

  return { url: address.origin, publishableKey };
}
