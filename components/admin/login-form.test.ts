import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { LoginForm } from "./login-form";

const html = renderToString(createElement(LoginForm));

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

test("sem JavaScript, o envio não leva a senha a lugar nenhum", () => {
  const form = tag("form", "");
  expect(form).toContain('method="dialog"');
  expect(form).toContain("noValidate");
  expect(form).not.toContain("action=");
  expect(html).toMatch(
    /<noscript>.*Para entrar, ative o JavaScript do navegador\..*<\/noscript>/,
  );
});

test("o lugar da resposta existe desde o começo, vazio", () => {
  expect(html).toMatch(/<div role="alert"><\/div>/);
});

test("um botão de entrar, sem criar conta nem recuperar senha", () => {
  expect(html).toMatch(/<button type="submit"[^>]*>Entrar<\/button>/);
  expect(html).not.toMatch(/criar conta|cadastr|esqueci|<a\b/i);
});
