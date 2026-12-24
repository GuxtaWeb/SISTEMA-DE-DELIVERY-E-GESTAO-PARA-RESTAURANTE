import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { HoursScreen } from "./hours-screen";

const html = renderToString(
  createElement(HoursScreen, {
    initial: [
      { weekday: 5, opensAt: "18:00", closesAt: "02:00" },
      { weekday: 5, opensAt: "11:00", closesAt: "15:00" },
    ],
    save: vi.fn(),
  }),
);

test("cada campo tem nome com o dia e o turno", () => {
  expect(html).toContain('aria-label="Sexta, turno 1, abre"');
  expect(html).toContain('aria-label="Sexta, turno 2, fecha"');
  expect(html).toContain('aria-label="Remover turno 2 de Sexta"');
});

test("o turno que passa da meia-noite é dito por extenso", () => {
  expect(html).toContain("Fecha às 2h de sábado");
});

test("dia sem turno diz Fechado, e a semana começa na segunda", () => {
  expect(html.match(/>Fechado</g)).toHaveLength(6);
  expect(html.indexOf(">Segunda<")).toBeLessThan(html.indexOf(">Domingo<"));
});
