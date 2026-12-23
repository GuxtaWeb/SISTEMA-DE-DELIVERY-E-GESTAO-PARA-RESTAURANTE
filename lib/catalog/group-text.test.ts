import { describe, expect, test } from "vitest";
import { describeLimits, describeMissing } from "./group-text";

const limits = (minSelect: number, maxSelect: number) => ({
  minSelect,
  maxSelect,
});

describe("describeLimits", () => {
  test("conta quantas escolher quando o grupo é obrigatório", () => {
    expect(describeLimits(limits(1, 1))).toBe("Escolha 1");
    expect(describeLimits(limits(4, 4))).toBe("Escolha 4");
    expect(describeLimits(limits(1, 3))).toBe("Escolha de 1 a 3");
  });

  test("conta o máximo quando é opcional", () => {
    expect(describeLimits(limits(0, 1))).toBe("Opcional");
    expect(describeLimits(limits(0, 5))).toBe("Até 5");
  });
});

test("describeMissing concorda com a quantidade", () => {
  expect(describeMissing(1)).toBe("Falta escolher 1");
  expect(describeMissing(3)).toBe("Faltam 3");
});
