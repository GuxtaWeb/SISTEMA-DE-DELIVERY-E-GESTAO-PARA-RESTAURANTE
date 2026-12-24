import { describe, expect, test } from "vitest";
import { titleWidth } from "@/lib/scenes/title-width";
import { nameLines } from "./name-lines";

const LONG = "Restaurante e Pizzaria Dona Conceição da Serra Grande";
const UNBROKEN = "Supercalifragilisticoexpialidoso Lanches";

const widest = (lines: string[]) => Math.max(...lines.map(titleWidth));

test.each(["Tacho", "Churrascaria"])("%s fica em uma linha", (name) => {
  expect(nameLines(name)).toEqual([name]);
});

test("quebra entre as palavras, em linhas equilibradas", () => {
  expect(nameLines("Açaí do João")).toEqual(["Açaí do", "João"]);
  const lines = nameLines(LONG);

  expect(lines).toHaveLength(3);
  expect(lines.join(" ")).toBe(LONG);
  expect(widest(lines)).toBeLessThan(titleWidth(LONG) / 2);
});

test("usa só as linhas de que precisa", () => {
  expect(nameLines("Açaí do João", { fits: 20 })).toEqual(["Açaí do João"]);
  expect(nameLines(LONG, { maxLines: 2 })).toHaveLength(2);
});

describe("palavra que não cabe", () => {
  test("é partida com hífen e não perde letra", () => {
    const lines = nameLines(UNBROKEN);

    expect(widest(lines)).toBeLessThanOrEqual(13);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(" ").replaceAll("- ", "")).toBe(UNBROKEN);
  });

  test("sem nenhum espaço, mesmo com 60 letras, não passa do limite", () => {
    const lines = nameLines("a".repeat(60), { maxLines: 6 });

    expect(widest(lines)).toBeLessThanOrEqual(13);
    expect(lines.join("").replaceAll("-", "")).toBe("a".repeat(60));
  });

  test("pedaços que voltam para a mesma linha não ficam com hífen", () => {
    expect(nameLines("Churrascaria", { maxWord: 5, maxLines: 1 })).toEqual([
      "Churrascaria",
    ]);
  });
});

test("espaços sobrando somem", () => {
  expect(nameLines("  Tacho   ")).toEqual(["Tacho"]);
  expect(nameLines("   ")).toEqual([]);
});
