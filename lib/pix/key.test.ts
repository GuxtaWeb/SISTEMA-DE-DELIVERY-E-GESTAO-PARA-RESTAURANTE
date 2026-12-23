import { expect, test } from "vitest";
import { normalizePixKey } from "./key";

test.each([
  [
    " Fulano_da_Silva.Recebedor@Example.com ",
    "fulano_da_silva.recebedor@example.com",
  ],
  ["+55 61 91234-5678", "+5561912345678"],
  ["(61) 91234-5678", "+5561912345678"],
  ["61912345678", "+5561912345678"],
  ["61 91234 5678", "+5561912345678"],
  // CPF válido com cara de celular continua CPF.
  ["11900000083", "11900000083"],
  ["119.000.000-83", "11900000083"],
  ["123456789-09", "12345678909"],
  // Escrito como telefone é telefone, mesmo quando a conta do CPF fecha.
  ["11 90000-0083", "+5511900000083"],
  ["11 90000 0083", "+5511900000083"],
  ["11-90000-0083", "+5511900000083"],
  ["11900000-083", "+5511900000083"],
  ["123.456.789-09", "12345678909"],
  ["00.038.166/0001-05", "00038166000105"],
  ["12abc34501de35", "12ABC34501DE35"],
  ["12.ABC.345/01DE-35", "12ABC34501DE35"],
  [
    "123E4567-E12B-12D1-A456-426655440000",
    "123e4567-e12b-12d1-a456-426655440000",
  ],
])("%s vira %s", (typed, key) => {
  expect(normalizePixKey(typed)).toBe(key);
});

test.each([
  "",
  "minha chave",
  "fulano@example",
  `${"a".repeat(70)}@example.com`,
  // Verificador errado.
  "123.456.789-00",
  "11111111111",
  "00038166000106",
  "00000000000000",
  "12ABC34501DE36",
  // Telefone fixo, sem DDD e de outro país.
  "(61) 3234-5678",
  "912345678",
  "+1 202 555 0100",
  "123e4567e12b12d1a456426655440000",
])("não reconhece %s", (typed) => {
  expect(normalizePixKey(typed)).toBeNull();
});
