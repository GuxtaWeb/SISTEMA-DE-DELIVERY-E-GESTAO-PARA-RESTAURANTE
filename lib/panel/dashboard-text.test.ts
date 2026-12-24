import { expect, test } from "vitest";
import { soldText, stepLabel } from "./dashboard-text";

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
  expect([1, 3].map(soldText)).toEqual(["1 vendido", "3 vendidos"]);
});
