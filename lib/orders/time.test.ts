import { expect, test } from "vitest";
import { formatOrderTime, formatScheduled, formatWaiting, waitingMinutes } from "./time";

const ZONE = "America/Sao_Paulo";
const at = (iso: string) => Date.parse(iso);

test("minutos inteiros, nunca negativos", () => {
  const created = "2026-12-23T22:00:00Z";

  expect(waitingMinutes(created, at("2026-12-23T22:12:59Z"))).toBe(12);
  expect(waitingMinutes(created, at("2026-12-23T21:50:00Z"))).toBe(0);
});

test.each([
  [0, "agora"],
  [12, "12 min"],
  [60, "1 h 00"],
  [65, "1 h 05"],
  [1439, "23 h 59"],
  [1440, "1 dia"],
  [4400, "3 dias"],
])("espera de %i minutos: %s", (minutes, text) => {
  expect(formatWaiting(minutes)).toBe(text);
});

test("hora no fuso do restaurante, com a data quando é de outro dia", () => {
  const created = "2026-12-22T22:42:00Z";

  expect(formatOrderTime(created, ZONE, at("2026-12-23T02:00:00Z"))).toBe(
    "19:42",
  );
  expect(formatOrderTime(created, ZONE, at("2026-12-23T04:00:00Z"))).toBe(
    "22/12, 19:42",
  );
  // Sem relógio ainda (no servidor), só a hora.
  expect(formatOrderTime(created, ZONE, null)).toBe("19:42");
});

test("o marcado sempre diz o dia", () => {
  const scheduled = "2026-12-23T22:42:00Z";
  const say = (now: number | null) => formatScheduled(scheduled, ZONE, now);

  expect(say(at("2026-12-23T12:00:00Z"))).toBe("hoje, 19:42");
  expect(say(at("2026-12-22T12:00:00Z"))).toBe("23/12, 19:42");
  expect(say(null)).toBe("19:42");
});
