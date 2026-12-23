// Marca o pedido a que a pessoa foi levada porque o envio anterior já tinha entrado.
const KEY = "pedido-repetido";

/** Vale quando o navegador bloqueia o armazenamento. */
let marked: string | null = null;

export function markRepeated(token: string) {
  marked = token;
  try {
    sessionStorage.setItem(KEY, token);
  } catch {}
}

export function wasRepeated(token: string): boolean {
  if (marked === token) return true;
  try {
    return sessionStorage.getItem(KEY) === token;
  } catch {
    return false;
  }
}
