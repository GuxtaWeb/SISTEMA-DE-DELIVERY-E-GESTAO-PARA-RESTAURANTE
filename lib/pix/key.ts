import type { PixKeyType } from "@/types/settings";

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const RANDOM = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** DDD e um celular, que começa com 9. */
const CELLPHONE = /^[1-9]{2}9\d{8}$/;
/** Solto ou separado como CPF. "11 90000-0083" é telefone, mesmo se a conta fechar. */
const CPF = /^\d{3}[. ]?\d{3}[. ]?\d{3}[-/ ]?\d{2}$/;

/**
 * A chave no formato do BR Code (Manual de Padrões para Iniciação do Pix,
 * §2.5.1). Null é o que não se reconhece: melhor ficar sem código do que o
 * dinheiro ir para outra pessoa.
 */
export function normalizePixKey(text: string): string | null {
  const typed = text.trim();
  if (typed.includes("@")) {
    const email = typed.toLowerCase();
    return email.length <= 77 && EMAIL.test(email) ? email : null;
  }
  if (RANDOM.test(typed.toLowerCase())) return typed.toLowerCase();
  if (/[+(]/.test(typed)) return phoneKey(typed);

  if (!/^[0-9a-z./ -]+$/i.test(typed)) return null;
  const bare = typed.replace(/[./ -]/g, "").toUpperCase();
  if (/^\d{11}$/.test(bare)) {
    if (CPF.test(typed) && hasCheckDigits(bare, 11)) return bare;
    // Com ponto ou barra, quem digitou quis escrever um documento.
    return /[./]/.test(typed) ? null : phoneKey(bare);
  }
  return isCnpj(bare) ? bare : null;
}

/**
 * A chave canônica, só se for daquele tipo. O tipo desempata os 11 dígitos que
 * servem de CPF e de celular.
 */
export function pixKeyOf(type: PixKeyType, typed: string): string | null {
  const text = typed.trim();
  if (type === "phone") return phoneKey(text);
  if (type === "cpf") {
    if (!/^[\d./ -]+$/.test(text)) return null;
    const bare = text.replace(/\D/g, "");
    return bare.length === 11 && hasCheckDigits(bare, 11) ? bare : null;
  }
  const key = normalizePixKey(text);
  if (!key) return null;
  if (type === "email") return key.includes("@") ? key : null;
  if (type === "random") return RANDOM.test(key) ? key : null;
  return isCnpj(key) ? key : null;
}

function phoneKey(text: string): string | null {
  if (!/^[\d+() -]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    if (!digits.startsWith("55")) return null;
    digits = digits.slice(2);
  }
  return CELLPHONE.test(digits) ? `+55${digits}` : null;
}

/** O CNPJ novo aceita letras: cada caractere vale o código ASCII menos 48. */
function isCnpj(text: string): boolean {
  return /^[0-9A-Z]{12}\d{2}$/.test(text) && hasCheckDigits(text, 9);
}

/**
 * Os dois verificadores, módulo 11. Os pesos crescem da direita para a
 * esquerda, a partir de 2, e voltam a 2 depois de `maxWeight`.
 */
function hasCheckDigits(text: string, maxWeight: number): boolean {
  // Todos iguais passam na conta, mas não existem.
  if (/^(.)\1*$/.test(text)) return false;
  return [text.length - 2, text.length - 1].every((size) => {
    let sum = 0;
    for (let index = 0; index < size; index++) {
      const weight = ((size - 1 - index) % (maxWeight - 1)) + 2;
      sum += (text.charCodeAt(index) - 48) * weight;
    }
    const rest = sum % 11;
    return Number(text[size]) === (rest < 2 ? 0 : 11 - rest);
  });
}
