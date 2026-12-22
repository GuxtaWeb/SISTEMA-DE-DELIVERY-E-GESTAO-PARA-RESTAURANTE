import { describe, expect, test } from "vitest";
import { searchText, matchesSearch } from "./search";

const cheesecake = searchText([
  "Cheesecake de goiabada",
  "Base de biscoito e calda de goiaba",
  "Doces",
]);

describe("matchesSearch", () => {
  test.each([
    ["sem digitar nada", ""],
    ["só com espaços", "   "],
    ["maiúsculas", "GOIABADA"],
    ["começo da palavra", "chees"],
    ["palavras fora de ordem", "goiaba biscoito"],
    ["nome da categoria", "doces"],
    ["pontuação no meio", "cheesecake, goiabada!"],
  ])("encontra: %s", (_, query) => {
    expect(matchesSearch(cheesecake, query)).toBe(true);
  });

  test("ignora acento dos dois lados", () => {
    expect(matchesSearch(searchText(["Açaí na tigela"]), "acai")).toBe(true);
    expect(matchesSearch(searchText(["Acai"]), "açaí")).toBe(true);
  });

  test("exige todas as palavras", () => {
    expect(matchesSearch(cheesecake, "cheesecake morango")).toBe(false);
  });

  test("não encontra pedaço do meio da palavra", () => {
    // "abada" está dentro de "goiabada", mas ninguém procura assim.
    expect(matchesSearch(cheesecake, "abada")).toBe(false);
  });

  test("acha palavra ligada por hífen", () => {
    expect(matchesSearch(searchText(["X-Tacho"]), "tacho")).toBe(true);
    expect(matchesSearch(searchText(["X-Tacho"]), "x-tacho")).toBe(true);
  });
});
