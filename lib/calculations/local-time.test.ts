import { describe, expect, test } from "vitest";
import { isLocalDateTime, toInstant, toLocalInput } from "./local-time";

const SP = "America/Sao_Paulo";
const NY = "America/New_York";
const KATHMANDU = "Asia/Kathmandu"; // +05:45

const iso = (local: string, zone: string) => toInstant(local, zone).toISOString();

describe("toInstant e toLocalInput", () => {
  test.each([
    ["2026-12-24T18:00", SP, "2026-12-24T21:00:00.000Z"],
    ["2026-12-24T18:00", NY, "2026-12-24T23:00:00.000Z"],
    ["2026-07-01T18:00", NY, "2026-07-01T22:00:00.000Z"],
    ["2026-12-24T18:00", KATHMANDU, "2026-12-24T12:15:00.000Z"],
    ["2027-01-01T00:00", KATHMANDU, "2026-12-31T18:15:00.000Z"],
  ])("%s em %s, ida e volta", (local, zone, instant) => {
    expect(iso(local, zone)).toBe(instant);
    expect(toLocalInput(instant, zone)).toBe(local);
  });

  test("aceita o texto que o Postgres devolve", () => {
    expect(toLocalInput("2026-12-24T21:00:00+00:00", SP)).toBe("2026-12-24T18:00");
  });

  // Em Nova York, 8/3/2026 pula das 2h para as 3h.
  test("hora que não existe avança para o primeiro instante válido", () => {
    for (const local of ["2026-03-08T02:00", "2026-03-08T02:30", "2026-03-08T02:59"]) {
      expect(iso(local, NY)).toBe("2026-03-08T07:00:00.000Z");
    }
    expect(iso("2026-03-08T01:59", NY)).toBe("2026-03-08T06:59:00.000Z");
    expect(iso("2026-03-08T03:00", NY)).toBe("2026-03-08T07:00:00.000Z");
  });

  // Em 1/11/2026 a 1h acontece duas vezes.
  test("hora repetida usa a primeira", () => {
    expect(iso("2026-11-01T01:30", NY)).toBe("2026-11-01T05:30:00.000Z");
    expect(toLocalInput("2026-11-01T06:30:00.000Z", NY)).toBe("2026-11-01T01:30");
  });

  test("data impossível ou fora do formato", () => {
    expect(isLocalDateTime("2028-02-29T10:00")).toBe(true);
    for (const text of [
      "",
      "2026-02-31T10:00",
      "2026-02-29T10:00",
      "2026-13-01T10:00",
      "2026-12-24T24:00",
      "2026-12-24",
      "2026-12-24T18:00:00",
      "0026-12-24T18:00",
    ]) {
      expect(isLocalDateTime(text), text).toBe(false);
      expect(() => toInstant(text, SP)).toThrow(RangeError);
    }
  });
});
