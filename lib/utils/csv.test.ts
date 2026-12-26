import { describe, expect, test } from "vitest";
import { CSV_BOM, csvFile, csvLine, type CsvCell } from "./csv";

const cell = (value: CsvCell) => csvLine([value]).slice(0, -2);

describe("linha e arquivo", () => {
  test("separa com ponto e vírgula e termina em CRLF", () => {
    expect(csvLine(["Pão", 2, null, { cents: 1050 }])).toBe(
      "Pão;2;;10,50\r\n",
    );
  });

  test("começa com o BOM e fecha também a última linha", () => {
    expect(CSV_BOM).toBe("\uFEFF");
    expect(csvFile([["Descrição"], ["Açaí à moda"]])).toBe(
      "\uFEFFDescrição\r\nAçaí à moda\r\n",
    );
    expect(csvFile([])).toBe("\uFEFF");
  });
});

describe("texto", () => {
  test.each([
    ["a;b", '"a;b"'],
    ['pizza "grande"', '"pizza ""grande"""'],
    ["uma\nduas", '"uma\nduas"'],
    ["uma\r\nduas", '"uma\r\nduas"'],
    ["uma\rduas", '"uma\rduas"'],
    ["vírgula, sozinha", "vírgula, sozinha"],
    ["", ""],
  ])("%j sai como %j", (value, expected) => {
    expect(cell(value)).toBe(expected);
  });

  test.each([
    "=1+1",
    "+55 11",
    "-12,50",
    "@SOMA(A1)",
    "＝1+1",
    "＋1",
    "－1",
    "＠a",
    "  =1+1",
    "\u00A0=1+1",
    "\u3000=1+1",
    "\u0000=1+1",
    "\u001F=1+1",
    "\u200B=1+1",
    "\u2060=1+1",
    "\uFEFF=1+1",
    "\u00AD=1+1",
    "\u034F=1+1",
    "\tAçaí",
  ])("neutraliza %j", (value) => {
    expect(cell(value)).toBe(`'${value}`);
  });

  test("neutraliza e ainda põe entre aspas", () => {
    expect(cell('=HYPERLINK("x";"y")')).toBe(`"'=HYPERLINK(""x"";""y"")"`);
    expect(cell("\n=1")).toBe(`"'\n=1"`);
    expect(cell("\rAçaí")).toBe(`"'\rAçaí"`);
  });

  test("não mexe em sinal no meio do texto", () => {
    expect(cell("2+2=4 - a@b.com")).toBe("2+2=4 - a@b.com");
  });
});

describe("números e dinheiro", () => {
  test.each([
    [0, "0"],
    [-0, "0"],
    [12.5, "12,5"],
    [-100, "-100"],
  ])("número %d sai como %s", (value, expected) => {
    expect(cell(value)).toBe(expected);
  });

  test.each([
    [0, "0,00"],
    [-0, "0,00"],
    [5, "0,05"],
    [-5, "-0,05"],
    [50, "0,50"],
    [123_456, "1234,56"],
    [-1250, "-12,50"],
    // Dividido por 100, este sairia com um centavo a mais.
    [Number.MAX_SAFE_INTEGER - 1, "90071992547409,90"],
    [Number.MAX_SAFE_INTEGER, "90071992547409,91"],
    [-Number.MAX_SAFE_INTEGER, "-90071992547409,91"],
  ])("%d centavos saem como %s", (cents, expected) => {
    expect(cell({ cents })).toBe(expected);
  });

  test.each([NaN, Infinity, -Infinity])("recusa o número %d", (value) => {
    expect(() => cell(value)).toThrow(RangeError);
  });

  test.each([1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "recusa %d centavos",
    (cents) => {
      expect(() => cell({ cents })).toThrow(RangeError);
    },
  );
});
