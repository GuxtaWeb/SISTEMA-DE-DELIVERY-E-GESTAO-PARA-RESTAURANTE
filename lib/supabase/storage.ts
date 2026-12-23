/* Sem `@/` nem dependências: o next.config.ts importa este arquivo. */

/** Onde começam os endereços das fotos, no bucket `cardapio`. */
export function photoBaseUrl(supabaseUrl: string): string {
  const base = supabaseUrl.replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/cardapio/`;
}
