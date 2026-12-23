import { describe, expect, test } from "vitest";
import { maskCep, maskPhone } from "./masks";

describe("maskCep", () => {
  test.each([
    ["", ""],
    ["12345", "12345"],
    ["123456", "12345-6"],
    ["12345678", "12345-678"],
    ["12345-678", "12345-678"],
    ["12.345-678 casa", "12345-678"],
    ["1234567899", "12345-678"],
  ])("%s vira %s", (typed, shown) => {
    expect(maskCep(typed)).toBe(shown);
  });
});

describe("maskPhone", () => {
  test.each([
    ["", ""],
    ["11", "11"],
    ["119", "(11) 9"],
    ["1133334444", "(11) 3333-4444"],
    ["11912345678", "(11) 91234-5678"],
    ["(11) 91234-5678", "(11) 91234-5678"],
    ["119123456789", "(11) 91234-5678"],
  ])("%s vira %s", (typed, shown) => {
    expect(maskPhone(typed)).toBe(shown);
  });

  test("tira o código do Brasil de um número colado", () => {
    expect(maskPhone("+55 11 91234-5678")).toBe("(11) 91234-5678");
    expect(maskPhone("551133334444")).toBe("(11) 3333-4444");
    expect(maskPhone("+55 55 91234-5678")).toBe("(55) 91234-5678");
  });

  test("dígito a mais no DDD 55 já na tela é ignorado", () => {
    expect(maskPhone("(55) 91234-56789")).toBe("(55) 91234-5678");
  });

  // Cada tecla entra no fim do que a máscara já escreveu.
  const typeKeys = (keys: string) =>
    [...keys].reduce((screen, key) => maskPhone(screen + key), "");

  test.each([
    ["+55 91 99123-4567", "(91) 99123-4567"],
    ["5592991234567", "(92) 99123-4567"],
    ["5511912345678", "(11) 91234-5678"],
    ["559123456789", "(55) 91234-5678"],
  ])("digitando %s, termina em %s", (keys, shown) => {
    expect(typeKeys(keys)).toBe(shown);
  });

  test.each([
    ["+55 91 3234-5678", "(91) 3234-5678"],
    ["+55 (55) 99123-4567", "(55) 99123-4567"],
    ["(55) 99123-4567", "(55) 99123-4567"],
  ])("colado, %s vira %s", (pasted, shown) => {
    expect(maskPhone(pasted)).toBe(shown);
  });

  test("o DDD 55, do interior gaúcho, não é o código do Brasil", () => {
    expect(maskPhone("55912345678")).toBe("(55) 91234-5678");
  });
});
