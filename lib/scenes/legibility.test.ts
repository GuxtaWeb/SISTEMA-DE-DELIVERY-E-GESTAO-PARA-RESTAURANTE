import { describe, expect, test } from "vitest";
import { checkLegibility, contrastRatio } from "./legibility";
import { sceneIds, scenes } from "./scenes";

describe("contraste entre duas cores", () => {
  test("vai de 1, cores iguais, a 21, preto no branco", () => {
    expect(contrastRatio("#FF8A3D", "#FF8A3D")).toBeCloseTo(1, 5);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
  });

  test("não depende da ordem", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
  });

  test("bate com o cinza de referência da WCAG", () => {
    // #767676 é o cinza mais claro que ainda passa de 4,5 no branco.
    expect(contrastRatio("#767676", "#FFFFFF")).toBeCloseTo(4.54, 2);
  });
});

describe("leitura nas cenas", () => {
  test.each(sceneIds)("%s tem contraste suficiente em todos os textos", (id) => {
    const failures = checkLegibility(scenes[id].palette).filter(
      (check) => check.ratio < check.minimum,
    );
    expect(failures).toEqual([]);
  });

  test("aponta o par de cores que não dá para ler", () => {
    const unreadable = { ...scenes.brasa.palette, muted: "#3A2018" as const };
    const failures = checkLegibility(unreadable).filter(
      (check) => check.ratio < check.minimum,
    );
    expect(failures.map((check) => check.pair)).toEqual(["Apoio no palco"]);
  });
});
