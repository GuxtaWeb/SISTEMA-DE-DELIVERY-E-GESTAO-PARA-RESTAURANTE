import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { SettingsScreen } from "./settings-screen";

const render = (acceptsSchedule: boolean) =>
  renderToString(
    createElement(SettingsScreen, {
      initial: {
        name: "Tacho",
        description: "",
        phone: "1132345678",
        whatsapp: "",
        address: "",
        pickupMinutes: "30",
        acceptsSchedule,
        scheduleDays: "7",
      },
      save: vi.fn(),
    }),
  );

test("o cadastro vem em três partes, com o teclado certo no telefone", () => {
  const html = render(true);

  for (const title of [
    "Seu restaurante",
    "Contato",
    "Preparo e agendamento",
  ]) {
    expect(html).toContain(`>${title}</h2>`);
  }
  expect(html).toMatch(/type="tel"[^>]*inputMode="tel"/i);
});

test("os dias à frente só aparecem com o agendamento ligado", () => {
  expect(render(true)).toContain("Quantos dias à frente");
  expect(render(false)).not.toContain("Quantos dias à frente");
});
