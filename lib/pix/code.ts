import type { Cents, PixReceiver } from "@/types/order";
import { normalizePixKey } from "./key";

type Payload = PixReceiver & { amount?: string; txid?: string };

/** ID, tamanho em dois dígitos e valor. */
const field = (id: string, value: string) =>
  `${id}${String(value.length).padStart(2, "0")}${value}`;

/** CRC-16/CCITT-FALSE: polinômio 0x1021, começando em 0xFFFF. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Monta o BR Code com os dados já limpos. Sem txid, vai "***". */
export function buildPayload({
  key,
  name,
  city,
  amount,
  txid = "***",
}: Payload): string {
  const body = [
    field("00", "01"),
    field("26", field("00", "br.gov.bcb.pix") + field("01", key)),
    field("52", "0000"),
    field("53", "986"),
    amount ? field("54", amount) : "",
    field("58", "BR"),
    field("59", name),
    field("60", city),
    field("62", field("05", txid)),
    // O verificador cobre até o próprio ID e tamanho.
    "6304",
  ].join("");
  return body + crc16(body);
}

/** O que o padrão permite em cada campo. */
export const PIX_NAME_MAX = 25;
export const PIX_CITY_MAX = 15;

/** Só ASCII, sem acento. */
export const pixText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\s/g, " ")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/ +/g, " ")
    .trim();

const clean = (text: string, maxLength: number) =>
  pixText(text).slice(0, maxLength).trimEnd();

/** O "Pix copia e cola" de um pedido, ou null quando não dá para montar. */
export function pixCode({
  receiver,
  amountCents,
  orderNumber,
}: {
  receiver: PixReceiver;
  amountCents: Cents;
  orderNumber: number;
}): string | null {
  const key = normalizePixKey(receiver.key);
  const name = clean(receiver.name, PIX_NAME_MAX);
  const city = clean(receiver.city, PIX_CITY_MAX);
  if (!key || !name || !city) return null;
  if (!Number.isInteger(amountCents) || amountCents <= 0) return null;

  return buildPayload({
    key,
    name,
    city,
    amount: (amountCents / 100).toFixed(2),
    txid: `PEDIDO${orderNumber}`,
  });
}

/** O de 1 centavo, para o dono conferir no banco para quem vai o dinheiro. */
export function testPixCode(receiver: PixReceiver): string | null {
  return pixCode({ receiver, amountCents: 1, orderNumber: 0 });
}
