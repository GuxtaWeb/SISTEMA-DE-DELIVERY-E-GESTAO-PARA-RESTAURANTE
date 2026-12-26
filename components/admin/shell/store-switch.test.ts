import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { SwitchChoices, SwitchStatus } from "./store-switch";

const choices = (error: string | null = null, onSeeMissing?: () => void) =>
  renderToString(
    createElement(SwitchChoices, {
      current: "closed",
      saving: null,
      error,
      onSeeMissing,
      onChoose: vi.fn(),
    }),
  );

test("as três escolhas dizem o que fazem, com a atual marcada", () => {
  const html = choices();

  expect(html).toContain("Seguir os horários");
  expect(html).toContain("Fica aberto até você fechar, mesmo fora do horário");
  expect(html).toContain("Ninguém consegue pedir até você abrir");
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html).toMatch(/aria-pressed="true"(?:(?!<\/button>)[\s\S])*Fechar agora/);
});

test("o motivo de não mudar aparece junto das escolhas", () => {
  const html = choices("Sua entrada venceu");

  expect(html).toContain("Sua entrada venceu");
  // Só o cadastro faltando tem para onde ir.
  expect(html).not.toContain("Ver o que falta");
});

test("cadastro faltando: diz o que falta e leva à lista", () => {
  const html = choices("Falta cadastrar: um produto.", vi.fn());

  expect(html).toMatch(
    /role="alert"[\s\S]*Falta cadastrar: um produto\.[\s\S]*href="\/admin\/dashboard"[^>]*>Ver o que falta/,
  );
});

test("a situação é dita por escrito, e não só pelo ponto", () => {
  const html = renderToString(
    createElement(SwitchStatus, {
      isOpen: false,
      title: "Fechado por você",
      detail: "Só volta quando você abrir",
    }),
  );

  expect(html).toContain("Fechado por você");
  expect(html).toContain("Só volta quando você abrir");
});
