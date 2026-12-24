import { describe, expect, test } from "vitest";
import { moneyText, readMoney } from "./money-input";

const plain = (text: string) => text.replace(/\s/g, " ");

describe("o que foi digitado no campo de dinheiro", () => {
  test("vira centavos", () => {
    expect(readMoney("12,50")).toBe(1250);
    expect(readMoney("R$ 1.000,00")).toBe(100000);
    expect(readMoney("0")).toBe(0);
  });

  test("vazio é sem valor", () => {
    expect(readMoney("")).toBeNull();
    expect(readMoney("   ")).toBeNull();
  });

  test("o que não é valor nunca vira vazio, para não apagar uma promoção", () => {
    for (const typed of ["doze", "12,", "-5", "1,234"]) {
      expect(readMoney(typed)).toBeNaN();
    }
  });

  test("o valor aparece em reais, e a ausência, em branco", () => {
    expect(plain(moneyText(1250))).toBe("R$ 12,50");
    expect(moneyText(null)).toBe("");
    expect(moneyText(Number.NaN)).toBe("");
    expect(readMoney(moneyText(123456))).toBe(123456);
  });
});
