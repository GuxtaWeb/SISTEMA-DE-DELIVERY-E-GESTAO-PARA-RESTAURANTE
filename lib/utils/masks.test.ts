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
  });

  test("o DDD 55, do interior gaúcho, não é o código do Brasil", () => {
    expect(maskPhone("55912345678")).toBe("(55) 91234-5678");
  });
});
