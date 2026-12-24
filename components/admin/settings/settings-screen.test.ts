import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { changedWhileSaving, SettingsScreen } from "./settings-screen";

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
        logo: null,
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

test("o logotipo vem na primeira parte, com a dica", () => {
  const html = render(true);

  expect(html).toContain("Logotipo");
  expect(html).toContain("De preferência sem fundo.");
});

test("depois de salvar, o logotipo é comparado pelo caminho", () => {
  const logo = { path: "marca/a.png", width: 2, height: 1, src: "a" };
  const form = {
    name: "Tacho",
    description: "",
    phone: "",
    whatsapp: "",
    address: "",
    pickupMinutes: "",
    acceptsSchedule: false,
    scheduleDays: "2",
    logo,
  };

  expect(changedWhileSaving(form, { ...form, logo: { ...logo } })).toEqual([]);
  expect(
    changedWhileSaving(
      { ...form, name: "Outro", logo: { ...logo, path: "marca/b.png" } },
      form,
    ),
  ).toEqual(["name", "logo"]);
  expect(changedWhileSaving({ ...form, logo: null }, form)).toEqual(["logo"]);
});
