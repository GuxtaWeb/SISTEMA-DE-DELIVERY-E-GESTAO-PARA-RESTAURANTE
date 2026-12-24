import { expect, test } from "vitest";
import { addRow, mergeWeek, toRows, toShifts } from "./week-rows";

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

test("o salvo de outro lugar entra nos dias sem alteração, e o digitado fica", () => {
  const saved = toShifts(toRows([shift(1, "11:00"), shift(5, "11:00")]));
  const rows = toRows(saved).map((row) =>
    row.weekday === 5 ? { ...row, opensAt: "12:00" } : row,
  );
  const incoming = [
    shift(1, "11:00"),
    shift(1, "18:00"),
    shift(5, "09:00"),
    shift(0, "10:00"),
  ];

  const merged = mergeWeek(rows, saved, incoming);

  expect(toShifts(merged)).toEqual([
    shift(1, "11:00"),
    shift(1, "18:00"),
    shift(5, "12:00"),
    shift(0, "10:00"),
  ]);
  expect(merged[0].key).toBe(rows[0].key);
  expect(merged[2]).toBe(rows[1]);
});

test("o turno apagado em outro lugar sai do dia sem alteração", () => {
  const saved = toShifts(toRows([shift(1, "11:00")]));

  expect(mergeWeek(toRows(saved), saved, [])).toEqual([]);
});
