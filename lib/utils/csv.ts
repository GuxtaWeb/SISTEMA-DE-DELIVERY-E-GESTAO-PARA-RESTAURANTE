/* CSV para o Excel em português: UTF-8 com BOM, ";" e CRLF. */

/** O tipo é escolhido por quem monta a linha: string é sempre texto. */
export type CsvCell = string | number | null | { cents: number };

export const CSV_BOM = "\uFEFF";

/*
 * O que o Excel leria como fórmula. Ele pula espaços e caracteres invisíveis
 * antes do sinal, e também aceita os sinais largos.
 */
const FORMULA =
  /^(?:[\t\r]|[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]*[=+\-@＝＋－＠])/u;
const NEEDS_QUOTES = /[;"\r\n]/;

function text(value: string): string {
  const safe = FORMULA.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Sobre os dígitos: dividir por 100 erra centavo em valor grande. */
function money(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError("Centavos precisam ser um inteiro seguro.");
  }
  const digits = String(Math.abs(cents)).padStart(3, "0");
  const sign = cents < 0 ? "-" : "";
  return `${sign}${digits.slice(0, -2)},${digits.slice(-2)}`;
}

function format(cell: CsvCell): string {
  if (cell === null) return "";
  if (typeof cell === "string") return text(cell);
  if (typeof cell === "object") return money(cell.cents);
  if (!Number.isFinite(cell)) {
    throw new RangeError("O CSV não aceita NaN nem infinito.");
  }
  return String(cell).replace(".", ",");
}

/** Uma linha com o fim dela, para a rota enviar aos poucos. */
export function csvLine(cells: CsvCell[]): string {
  return `${cells.map(format).join(";")}\r\n`;
}

export function csvFile(rows: CsvCell[][]): string {
  return CSV_BOM + rows.map(csvLine).join("");
}
