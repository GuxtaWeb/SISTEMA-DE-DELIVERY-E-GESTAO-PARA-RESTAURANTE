import { describe, expect, test } from "vitest";
import type { Operation, Shift } from "@/types/restaurant";
import {
  canScheduleAt,
  getLocalWeekday,
  getStoreStatus,
  isInShift,
  listSlots,
} from "./store-hours";

const sunday = 0;
const tuesday = 2;
const friday = 5;
const saturday = 6;

const shifts: Shift[] = [
  // Fora de ordem de propósito: o dono cadastra como quiser.
  { weekday: tuesday, opensAt: "18:00", closesAt: "23:00" },
  { weekday: tuesday, opensAt: "11:30", closesAt: "14:30" },
  { weekday: friday, opensAt: "18:00", closesAt: "02:00" },
  { weekday: saturday, opensAt: "18:00", closesAt: "02:00" },
];

const operation = (changes: Partial<Operation> = {}): Operation => ({
  mode: "schedule",
  timeZone: "America/Sao_Paulo",
  shifts,
  scheduleDays: 2,
  ...changes,
});

/** 22/12/2026 é uma terça-feira. Brasília está três horas atrás de UTC. */
const inSaoPaulo = (day: number, time: string) =>
  new Date(`2026-12-${day}T${time}:00-03:00`);

describe("pelo horário cadastrado", () => {
  test("aberto no meio do turno, com a hora de fechar", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(22, "20:00"))).toEqual({
      isOpen: true,
      closesAt: "23:00",
    });
  });

  test("abre no minuto da abertura", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(22, "18:00")).isOpen).toBe(
      true,
    );
  });

  test("fecha no minuto do fechamento", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(22, "23:00")).isOpen).toBe(
      false,
    );
  });

  test("antes de abrir, informa o primeiro turno de hoje", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(22, "09:00"))).toEqual({
      isOpen: false,
      nextOpening: { daysAhead: 0, weekday: tuesday, opensAt: "11:30" },
    });
  });

  test("entre o almoço e o jantar, informa a reabertura de hoje", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(22, "16:00"))).toEqual({
      isOpen: false,
      nextOpening: { daysAhead: 0, weekday: tuesday, opensAt: "18:00" },
    });
  });

  test("depois do último turno, pula os dias sem funcionamento", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(22, "23:30"))).toEqual({
      isOpen: false,
      nextOpening: { daysAhead: 3, weekday: friday, opensAt: "18:00" },
    });
  });

  test("com um único turno na semana, informa o da semana seguinte", () => {
    const onlyTuesday = operation({ shifts: [shifts[0]] });
    expect(getStoreStatus(onlyTuesday, inSaoPaulo(22, "23:30"))).toEqual({
      isOpen: false,
      nextOpening: { daysAhead: 7, weekday: tuesday, opensAt: "18:00" },
    });
  });

  test("sem turnos cadastrados, fica fechado e não promete horário", () => {
    expect(
      getStoreStatus(operation({ shifts: [] }), inSaoPaulo(22, "20:00")),
    ).toEqual({ isOpen: false, nextOpening: null, isMissingHours: true });
  });
});

describe("turno que passa da meia-noite", () => {
  test("continua aberto de madrugada, no dia seguinte", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(26, "01:00"))).toEqual({
      isOpen: true,
      closesAt: "02:00",
    });
  });

  test("fecha de madrugada e informa a abertura da noite", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(26, "02:00"))).toEqual({
      isOpen: false,
      nextOpening: { daysAhead: 0, weekday: saturday, opensAt: "18:00" },
    });
  });

  test("atravessa a virada de sábado para domingo", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(27, "01:00")).isOpen).toBe(
      true,
    );
  });

  test("não abre na madrugada anterior ao próprio dia", () => {
    expect(getStoreStatus(operation(), inSaoPaulo(25, "01:00")).isOpen).toBe(
      false,
    );
  });

  test("de meia-noite a meia-noite, fica aberto o dia inteiro e só nele", () => {
    const allSunday = operation({
      shifts: [{ weekday: sunday, opensAt: "00:00", closesAt: "00:00" }],
    });
    expect(getStoreStatus(allSunday, inSaoPaulo(27, "00:00")).isOpen).toBe(
      true,
    );
    expect(getStoreStatus(allSunday, inSaoPaulo(27, "23:59")).isOpen).toBe(
      true,
    );
    expect(getStoreStatus(allSunday, inSaoPaulo(28, "00:00")).isOpen).toBe(
      false,
    );
  });
});

test("usa o fuso do restaurante, e não o do servidor", () => {
  // Mesmo instante: 23h30 em São Paulo, 22h30 em Manaus.
  const instant = new Date("2026-12-23T02:30:00Z");
  expect(getStoreStatus(operation(), instant).isOpen).toBe(false);
  expect(
    getStoreStatus(operation({ timeZone: "America/Manaus" }), instant).isOpen,
  ).toBe(true);
});

describe("botão manual do dono", () => {
  test("fechado vence o horário e não promete quando abre", () => {
    expect(
      getStoreStatus(operation({ mode: "closed" }), inSaoPaulo(22, "20:00")),
    ).toEqual({ isOpen: false, nextOpening: null });
  });

  test("aberto vale fora do horário, sem hora para fechar", () => {
    expect(
      getStoreStatus(operation({ mode: "open" }), inSaoPaulo(22, "04:00")),
    ).toEqual({ isOpen: true, closesAt: null });
  });
});

test("o dia da semana é o do restaurante, não o do servidor", () => {
  // Já é quarta em Londres; em São Paulo ainda são 22h de terça.
  const instant = new Date("2026-12-23T01:00:00Z");
  expect(getLocalWeekday(instant, "America/Sao_Paulo")).toBe(2);
  expect(getLocalWeekday(instant, "UTC")).toBe(3);
});

test("o turno vale mesmo com o botão em outra posição", () => {
  const closed = operation({ mode: "closed" });
  expect(isInShift(closed, inSaoPaulo(22, "20:00"))).toBe(true);
  expect(isInShift(operation({ mode: "open" }), inSaoPaulo(22, "04:00"))).toBe(
    false,
  );
});

describe("horários para marcar", () => {
  const list = (
    now: Date,
    changes: Partial<Operation> = {},
    leadMinutes = 0,
  ) =>
    listSlots(operation(changes), now, leadMinutes).map(
      ({ day, time }) => `${day.slice(8)} ${time}`,
    );
  const only = (opensAt: string, closesAt: string, weekday = tuesday) => ({
    scheduleDays: 0,
    shifts: [{ weekday: weekday as Shift["weekday"], opensAt, closesAt }],
  });

  test("de meia em meia hora, sem a hora de fechar", () => {
    expect(list(inSaoPaulo(22, "09:00"), only("18:00", "20:00"))).toEqual([
      "22 18:00",
      "22 18:30",
      "22 19:00",
      "22 19:30",
    ]);
  });

  test("traz o instante, o dia e a hora de cada um", () => {
    const [first] = listSlots(
      operation(only("18:00", "20:00")),
      inSaoPaulo(22, "09:00"),
      0,
    );
    expect(first).toEqual({
      at: "2026-12-22T21:00:00.000Z",
      day: "2026-12-22",
      weekday: tuesday,
      time: "18:00",
    });
  });

  test("dois turnos no dia", () => {
    const slots = list(inSaoPaulo(22, "09:00"), { scheduleDays: 0 });
    expect(slots).toContain("22 14:00");
    expect(slots).not.toContain("22 14:30");
    expect(slots).not.toContain("22 17:30");
    expect(slots).toContain("22 18:00");
    expect(slots.at(-1)).toBe("22 22:30");
  });

  test("turno que vira a meia-noite: o dia é o do calendário", () => {
    const changes = { ...only("23:00", "01:00", friday), scheduleDays: 1 };
    expect(list(inSaoPaulo(25, "09:00"), changes)).toEqual([
      "25 23:00",
      "25 23:30",
      "26 00:00",
      "26 00:30",
    ]);
  });

  test("24 horas", () => {
    const slots = list(inSaoPaulo(22, "00:00"), only("00:00", "00:00"));
    expect(slots).toHaveLength(47);
    expect(slots[0]).toBe("22 00:30");
    expect(slots.at(-1)).toBe("22 23:30");
  });

  test("abertura fora da meia hora começa na próxima", () => {
    expect(list(inSaoPaulo(22, "09:00"), only("18:15", "19:30"))).toEqual([
      "22 18:30",
      "22 19:00",
    ]);
  });

  test("respeita a antecedência, inclusive no limite exato", () => {
    const changes = only("18:00", "20:00");
    expect(list(inSaoPaulo(22, "17:55"), changes, 35)[0]).toBe("22 18:30");
    expect(list(inSaoPaulo(22, "17:55"), changes, 36)[0]).toBe("22 19:00");
  });

  test("o horário de agora não vale, nem sem antecedência", () => {
    expect(list(inSaoPaulo(22, "18:00"), only("18:00", "20:00"))[0]).toBe(
      "22 18:30",
    );
  });

  test("o limite de dias é de calendário, também perto da meia-noite", () => {
    const changes = { scheduleDays: 1 };
    const days = (now: Date) =>
      [...new Set(list(now, changes).map((slot) => slot.slice(0, 2)))];
    // Sexta 23h: vai até sábado; a madrugada de domingo fica de fora.
    expect(days(inSaoPaulo(25, "23:00"))).toEqual(["25", "26"]);
    // Meia-noite e um de sábado já alcança o domingo.
    expect(days(inSaoPaulo(26, "00:01"))).toEqual(["26", "27"]);
  });

  test("com o botão em aberto, os turnos continuam valendo", () => {
    expect(
      list(inSaoPaulo(22, "04:00"), { mode: "open", ...only("18:00", "19:00") }),
    ).toEqual(["22 18:00", "22 18:30"]);
  });

  test.each([
    ["fechado no botão", { mode: "closed" as const }],
    ["agendamento desligado", { scheduleDays: null }],
    ["sem turnos", { shifts: [] }],
  ])("%s não tem horário", (_, changes) => {
    expect(list(inSaoPaulo(22, "09:00"), changes)).toEqual([]);
  });

  test("usa o fuso do restaurante", () => {
    const [first] = listSlots(
      operation({ ...only("18:00", "20:00"), timeZone: "Asia/Kolkata" }),
      new Date("2026-12-22T05:00:00Z"),
      0,
    );
    expect(first.at).toBe("2026-12-22T12:30:00.000Z");
    expect(first.time).toBe("18:00");
  });

  test("no começo do horário de verão, a hora que não existe não aparece", () => {
    const slots = listSlots(
      operation({
        ...only("01:00", "04:00", sunday),
        timeZone: "America/New_York",
      }),
      new Date("2027-03-14T05:00:00Z"),
      0,
    );
    expect(slots.map(({ time }) => time)).toEqual([
      "01:00",
      "01:30",
      "03:00",
      "03:30",
    ]);
  });

  test("no fim dele, a hora repetida aparece uma vez", () => {
    const slots = listSlots(
      operation({
        ...only("01:00", "02:30", sunday),
        timeZone: "America/New_York",
      }),
      new Date("2026-11-01T04:00:00Z"),
      0,
    );
    expect(slots.map(({ time }) => time)).toEqual(["01:00", "01:30", "02:00"]);
  });
});

describe("horário já escolhido", () => {
  const now = inSaoPaulo(22, "20:00");
  const can = (at: Date, changes: Partial<Operation> = {}) =>
    canScheduleAt(operation(changes), at, now);

  test("vale no turno, no futuro e dentro dos dias", () => {
    expect(can(inSaoPaulo(22, "20:30"))).toBe(true);
    // Sexta está a três dias: fora do limite de dois.
    expect(can(inSaoPaulo(25, "19:00"))).toBe(false);
    expect(can(inSaoPaulo(25, "19:00"), { scheduleDays: 3 })).toBe(true);
  });

  test("não vale passado, agora ou fora do turno", () => {
    expect(can(inSaoPaulo(22, "19:00"))).toBe(false);
    expect(can(now)).toBe(false);
    expect(can(inSaoPaulo(22, "23:00"))).toBe(false);
  });

  test("não vale desligado nem fechado no botão", () => {
    const at = inSaoPaulo(22, "20:30");
    expect(can(at, { scheduleDays: null })).toBe(false);
    expect(can(at, { mode: "closed" })).toBe(false);
  });
});
