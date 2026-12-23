import { expect, test } from "vitest";
import { localDay, nextDay, startOfDay } from "./day";

test("o dia é o do fuso, não o do servidor", () => {
  const instant = new Date("2026-12-24T01:30:00Z");

  expect(localDay(instant, "America/Sao_Paulo")).toBe("2026-12-23");
  expect(localDay(instant, "Asia/Tokyo")).toBe("2026-12-24");
});

test("o dia seguinte vira mês e ano", () => {
  expect(nextDay("2026-12-31")).toBe("2027-01-01");
  expect(nextDay("2028-02-28")).toBe("2028-02-29");
});

test.each([
  ["America/Sao_Paulo", "2026-12-23", "2026-12-23T03:00:00.000Z"],
  ["America/Manaus", "2026-12-23", "2026-12-23T04:00:00.000Z"],
  ["Asia/Kolkata", "2026-12-23", "2026-12-22T18:30:00.000Z"],
  ["Pacific/Kiritimati", "2026-12-23", "2026-12-22T10:00:00.000Z"],
  // Horário de verão: antes e depois da mudança.
  ["America/New_York", "2026-03-08", "2026-03-08T05:00:00.000Z"],
  ["America/New_York", "2026-03-09", "2026-03-09T04:00:00.000Z"],
  // Meia-noite que não existiu: o dia começou à 1h.
  ["America/Sao_Paulo", "2018-11-04", "2018-11-04T03:00:00.000Z"],
])("o começo do dia em %s, %s", (timeZone, day, start) => {
  expect(startOfDay(day, timeZone).toISOString()).toBe(start);
});
