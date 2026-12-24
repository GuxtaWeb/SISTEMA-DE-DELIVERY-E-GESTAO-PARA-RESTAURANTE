import { maskPhone } from "./masks";

/* O telefone do restaurante, guardado só com dígitos ou já escrito. */

/** Os 10 ou 11 dígitos com DDD, com ou sem o 55 na frente. Senão, null. */
function nationalNumber(stored: string): string | null {
  const digits = stored.replace(/\D/g, "");
  const local =
    digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits;
  // DDD não começa com zero: 0800 não é telefone de DDD.
  return /^[1-9]\d{9,10}$/.test(local) ? local : null;
}

/** Só dígitos ganham a máscara; texto já escrito fica como veio. */
export function formatPhone(stored: string): string {
  const digits = /^\+?\d+$/.test(stored) ? nationalNumber(stored) : null;
  return digits ? maskPhone(digits) : stored;
}

/** O endereço que abre a conversa, ou null se o número não serve. */
export function whatsappUrl(stored: string | null): string | null {
  const number = stored ? nationalNumber(stored) : null;
  return number && `https://wa.me/55${number}`;
}
