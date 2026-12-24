import { expect, test } from "vitest";
import { normalizePixKey, pixKeyOf } from "./key";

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

const KINDS = ["cpf", "cnpj", "phone", "email", "random"] as const;

test.each([
  ["email", " Fulano_da_Silva.Recebedor@Example.com ", "fulano_da_silva.recebedor@example.com"],
  ["phone", "+55 61 91234-5678", "+5561912345678"],
  ["phone", "(61) 91234-5678", "+5561912345678"],
  // Os mesmos 11 dígitos: vale o tipo escolhido.
  ["phone", "11900000083", "+5511900000083"],
  ["phone", "11900000-083", "+5511900000083"],
  ["cpf", "11900000083", "11900000083"],
  ["cpf", "11 90000-0083", "11900000083"],
  ["cpf", "123.456.789-09", "12345678909"],
  ["cnpj", "00.038.166/0001-05", "00038166000105"],
  ["cnpj", "12abc34501de35", "12ABC34501DE35"],
  ["random", "123E4567-E12B-12D1-A456-426655440000", "123e4567-e12b-12d1-a456-426655440000"],
] as const)("do tipo %s, %s vira %s, e a loja lê igual sem o tipo", (kind, typed, key) => {
  expect(pixKeyOf(kind, typed)).toBe(key);
  expect(normalizePixKey(key)).toBe(key);
});

test.each([
  ["fulano_da_silva.recebedor@example.com", ["email"]],
  ["+55 61 91234-5678", ["phone"]],
  ["(61) 91234-5678", ["phone"]],
  ["123.456.789-09", ["cpf"]],
  ["00.038.166/0001-05", ["cnpj"]],
  ["123e4567-e12b-12d1-a456-426655440000", ["random"]],
  ["11900000083", ["cpf", "phone"]],
  ["minha chave", []],
  ["123.456.789-00", []],
  ["", []],
] as const)("%s só é chave dos tipos dela", (typed, kinds) => {
  expect(KINDS.filter((kind) => pixKeyOf(kind, typed) !== null)).toEqual(kinds);
});
