import { expect, test } from "vitest";
import { chartData, shortBRL, soldText, stepLabel } from "./dashboard-text";

test.each([
  ["2026-12-24T18:00", "hour", "18h"],
  ["2026-12-24T00:00", "hour", "0h"],
  ["2026-12-24", "day", "24/12"],
  ["2026-12", "month", "dez/2026"],
  ["2027-01", "month", "jan/2027"],
] as const)("o passo %s por %s é %s", (at, step, label) => {
  // O texto já é local: o fuso da máquina (Tóquio, nos testes) não entra.
  expect(stepLabel(at, step)).toBe(label);
});

test("quantos saíram, no singular e no plural", () => {
  expect([1, 3, 1234].map(soldText)).toEqual([
    "1 vendido",
    "3 vendidos",
    "1.234 vendidos",
  ]);
});

test.each([
  [0, "R$ 0"],
  [50_000, "R$ 500"],
  [150_000, "R$ 1,5 mil"],
  [200_000_000, "R$ 2 mi"],
])("no eixo, %i centavos é %s", (cents, text) => {
  expect(shortBRL(cents).replaceAll("\u00a0", " ")).toBe(text);
});

test("o gráfico usa os mesmos rótulos da tabela", () => {
  const points = [{ at: "2026-12-24", orders: 2, salesCents: 5000 }];

  expect(chartData(points, "day")).toEqual([
    { label: "24/12", orders: 2, salesCents: 5000 },
  ]);
});
