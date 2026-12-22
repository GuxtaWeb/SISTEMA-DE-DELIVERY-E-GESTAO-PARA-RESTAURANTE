/*
 * Formatam enquanto a pessoa digita, então aceitam número pela metade. Se o
 * valor está completo é a validação que diz.
 */

/** "12345678" vira "12345-678". */
export function maskCep(typed: string): string {
  const digits = onlyDigits(typed).slice(0, 8);
  return digits.length > 5
    ? `${digits.slice(0, 5)}-${digits.slice(5)}`
    : digits;
}

/** "11912345678" vira "(11) 91234-5678"; fixo tem um dígito a menos. */
export function maskPhone(typed: string): string {
  const digits = withoutCountryCode(onlyDigits(typed)).slice(0, 11);
  if (digits.length <= 2) return digits;

  const dash = digits.length > 10 ? 7 : 6;
  const end = digits.slice(dash);
  return `(${digits.slice(0, 2)}) ${digits.slice(2, dash)}${end && `-${end}`}`;
}

function onlyDigits(typed: string): string {
  return typed.replace(/\D/g, "");
}

/** Só passa de 11 dígitos com o 55 do Brasil na frente. */
function withoutCountryCode(digits: string): string {
  return digits.length > 11 && digits.startsWith("55")
    ? digits.slice(2)
    : digits;
}
