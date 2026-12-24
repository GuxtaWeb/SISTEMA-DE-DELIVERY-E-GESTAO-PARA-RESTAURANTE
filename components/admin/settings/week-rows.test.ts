import { expect, test } from "vitest";
import { addRow, toRows, toShifts } from "./week-rows";

const shift = (weekday: 0 | 1 | 5, opensAt: string) => ({
  weekday,
  opensAt,
  closesAt: "23:00",
});

test("a semana começa na segunda, com os turnos do dia em ordem", () => {
  const rows = toRows([
    shift(0, "11:00"),
    shift(5, "18:00"),
    shift(5, "11:00"),
    shift(1, "18:00"),
  ]);

  expect(toShifts(rows)).toEqual([
    shift(1, "18:00"),
    shift(5, "11:00"),
    shift(5, "18:00"),
    shift(0, "11:00"),
  ]);
  expect(new Set(rows.map(({ key }) => key)).size).toBe(4);
});

test("o turno novo entra no fim do dia dele, em branco", () => {
  const rows = addRow(toRows([shift(1, "18:00"), shift(5, "18:00")]), 1);

  expect(rows.map(({ weekday, opensAt }) => [weekday, opensAt])).toEqual([
    [1, "18:00"],
    [1, ""],
    [5, "18:00"],
  ]);
});
