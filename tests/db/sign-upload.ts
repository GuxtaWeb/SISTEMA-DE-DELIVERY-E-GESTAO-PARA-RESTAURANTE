/**
 * Pede um endereço de envio no bucket: o Storage confere a permissão sem gravar.
 * Sem corpo, de propósito: o tipo do pedido entra na conferência, e o `{}` em JSON
 * do supabase-js é recusado até para o administrador, o que não provaria nada.
 */
export async function signUpload(
  url: string,
  headers: Record<string, string>,
  path: string,
) {
  const response = await fetch(
    `${url}/storage/v1/object/upload/sign/cardapio/${path}`,
    { method: "POST", headers },
  );
  return { status: response.status, body: await response.json() };
}
