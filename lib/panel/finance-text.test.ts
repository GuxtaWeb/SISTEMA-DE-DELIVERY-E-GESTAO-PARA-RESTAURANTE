import { expect, test } from "vitest";
import { chartData, stepLabel } from "./dashboard-text";
import { changeText, rangeText, shareText, signedBRL } from "./finance-text";

const plain = (text: string) => text.replaceAll("\u00a0", " ");

test("a semana é dita pela segunda-feira, no eixo e na tabela", () => {
  expect(stepLabel("2026-12-21", "week")).toBe("21/12");
  expect(
    chartData([{ at: "2026-12-21", orders: 1, salesCents: 100 }], "week"),
  ).toEqual([{ label: "21/12", orders: 1, salesCents: 100 }]);
});

test("dias de dois anos levam o ano; os de um só, não", () => {
  const labels = (...days: string[]) =>
    chartData(
      days.map((at) => ({ at, orders: 0, salesCents: 0 })),
      "day",
    ).map(({ label }) => label);

  expect(labels("2026-12-31", "2027-01-01")).toEqual(["31/12/26", "01/01/27"]);
  expect(labels("2026-12-30", "2026-12-31")).toEqual(["30/12", "31/12"]);
  expect(labels()).toEqual([]);
});

test("porcentagem com uma casa, e o que é pouco não vira zero", () => {
  expect(shareText(1, 3)).toBe("33,3%");
  expect(shareText(1, 1_000_000)).toBe("menos de 0,1%");
  expect(shareText(0, 100)).toBe("0%");
  expect(shareText(1, 0)).toBeNull();
});

test("variação com sinal, ou o motivo de não haver", () => {
  expect(changeText(150, 100)).toBe("+50%");
  expect(changeText(875, 1000)).toBe("-12,5%");
  expect(changeText(100, 100)).toBe("0%");
  expect(changeText(100, 0)).toBe("antes era zero");
  expect(changeText(100, -1)).toBe("antes era negativo");
});

test("diferença com sinal e datas do período", () => {
  expect([500, -500, 0].map((cents) => plain(signedBRL(cents)))).toEqual([
    "+R$ 5,00",
    "-R$ 5,00",
    "R$ 0,00",
  ]);
  expect(rangeText({ from: "2026-12-01", to: "2026-12-26" })).toBe(
    "01/12/2026 a 26/12/2026",
  );
  expect(rangeText({ from: "2026-12-26", to: "2026-12-26" })).toBe(
    "26/12/2026",
  );
});
