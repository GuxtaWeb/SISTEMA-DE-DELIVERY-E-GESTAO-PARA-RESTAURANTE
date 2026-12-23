import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { LoginForm } from "./login-form";

const state = vi.hoisted(() => ({
  current: null as null | [string, () => void, boolean],
}));

// Sem navegador, é o único jeito de ver a tela com uma resposta ou enviando.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useActionState: (...args: Parameters<typeof react.useActionState>) =>
      state.current ?? react.useActionState(...args),
  };
});

const render = () =>
  renderToString(createElement(LoginForm, { action: async () => "" }));

let html = "";
beforeEach(() => {
  state.current = null;
  html = render();
});

/** A etiqueta de abertura do primeiro elemento com o trecho dado. */
const tag = (name: string, has: string) =>
  html.match(new RegExp(`<${name}\\b[^>]*${has}[^>]*>`))?.[0] ?? "";

test("e-mail e senha com tipo e preenchimento automático certos", () => {
  const email = tag("input", 'name="email"');
  expect(email).toContain('type="email"');
  expect(email).toContain('autoComplete="username"');
  expect(email).toContain('autoCapitalize="none"');
  expect(email).toContain('spellCheck="false"');
  expect(email).toContain("required");

  const password = tag("input", 'name="password"');
  expect(password).toContain('type="password"');
  expect(password).toContain('autoComplete="current-password"');
  expect(password).toContain("required");
});

test("cada campo tem o rótulo ligado", () => {
  for (const [name, label] of [
    ["email", "E-mail"],
    ["password", "Senha"],
  ]) {
    const id = tag("input", `name="${name}"`).match(/ id="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toMatch(
      new RegExp(`<label for="${id}"[^>]*>${label}</label>`),
    );
  }
});

// O method="POST" só aparece com uma Server Action de verdade: provado no build.
test("o envio nunca leva a senha no endereço, e funciona sem JavaScript", () => {
  const form = tag("form", "");
  expect(form).toContain("action=");
  expect(form).toContain("noValidate");
  expect(form).not.toMatch(/method="(get|dialog)"/i);
  expect(html).not.toContain("<noscript>");
});

test("o lugar da resposta existe desde o começo, vazio", () => {
  expect(html).toMatch(/<div role="alert"><\/div>/);
});

test("um botão de entrar, sem criar conta nem recuperar senha", () => {
  expect(html).toMatch(/<button type="submit"[^>]*>Entrar<\/button>/);
  expect(html).not.toMatch(/criar conta|cadastr|esqueci|<a\b/i);
});

test("a resposta do servidor aparece no lugar dela", () => {
  state.current = ["E-mail ou senha não conferem.", () => {}, false];

  expect(render()).toMatch(
    /<div role="alert"><p[^>]*>.*E-mail ou senha não conferem\.<\/p><\/div>/,
  );
});

test("enviando: sem a resposta velha e com o botão ainda alcançável", () => {
  state.current = ["E-mail ou senha não conferem.", () => {}, true];
  html = render();

  expect(html).toMatch(/<div role="alert"><\/div>/);
  expect(html).toMatch(/<button type="submit"[^>]*>Entrando…<\/button>/);
  expect(tag("button", "")).toContain('aria-disabled="true"');
  expect(tag("button", "")).not.toContain('disabled=""');
});
