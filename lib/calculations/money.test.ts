import { describe, expect, test } from "vitest";
import { formatBRL, parseBRL } from "./money";

// O Intl separa "R$" do número com um espaço que não quebra linha.
const nbsp = "\u00a0";

test("mostra centavos como reais", () => {
  expect(formatBRL(3290)).toBe(`R$${nbsp}32,90`);
});

test("separa os milhares com ponto", () => {
  expect(formatBRL(123456789)).toBe(`R$${nbsp}1.234.567,89`);
});

test("mostra zero com duas casas", () => {
  expect(formatBRL(0)).toBe(`R$${nbsp}0,00`);
});

describe("parseBRL lê o que a pessoa digitou", () => {
  test.each([
    ["100", 10000],
    ["100,5", 10050],
    ["100,50", 10050],
    ["100.50", 10050],
    ["R$ 1.000,00", 100000],
    ["1.000", 100000],
    [" 50 reais", 5000],
    ["0", 0],
    [`R$${nbsp}55,00`, 5500],
    ["  r$100  ", 10000],
    ["1 real", 100],
    ["9999999,99", 999999999],
  ])("%s", (typed, cents) => {
    expect(parseBRL(typed)).toBe(cents);
  });

  test.each([0, 5, 3290, 100000, 123456789, 999999999])(
    "lê de volta o que formatBRL escreve: %i",
    (cents) => {
      expect(parseBRL(formatBRL(cents))).toBe(cents);
    },
  );

  test.each([
    "",
    "nada",
    ",",
    "1,2,3",
    "-50",
    "10,999",
    "2x50",
    "50 + 50",
    "abc200",
    "1e5",
    "5 0",
    "R$ R$ 50",
    "50 reaiss",
    "10000000",
    "10.000.000",
    "99999999999999999999",
  ])(
    "%s não é um valor",
    (typed) => {
      expect(parseBRL(typed)).toBeNull();
    },
  );
});
