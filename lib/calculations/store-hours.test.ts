import { describe, expect, test } from "vitest";
import type { Operation, Shift } from "@/types/restaurant";
import { getLocalWeekday, getStoreStatus } from "./store-hours";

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
    ).toEqual({ isOpen: false, nextOpening: null });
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
