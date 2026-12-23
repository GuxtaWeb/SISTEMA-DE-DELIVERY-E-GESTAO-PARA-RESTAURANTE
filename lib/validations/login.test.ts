import { expect, test } from "vitest";
import { loginSchema } from "./login";

/** As mensagens de um campo, na ordem em que o esquema as dá. */
function messages(field: "email" | "password", value: string) {
  const form = { email: "ana@exemplo.com", password: "segredo", [field]: value };
  const result = loginSchema.safeParse(form);
  return result.error?.issues.map((issue) => issue.message) ?? [];
}

test("e-mail e senha certos passam, com o e-mail aparado", () => {
  expect(
    loginSchema.parse({ email: "  ana@exemplo.com ", password: "segredo" }),
  ).toEqual({ email: "ana@exemplo.com", password: "segredo" });
});

test("e-mail vazio pede o e-mail, com uma mensagem só", () => {
  expect(messages("email", "")).toEqual(["Diga seu e-mail."]);
  expect(messages("email", "   ")).toEqual(["Diga seu e-mail."]);
});

test("e-mail com formato errado mostra um exemplo", () => {
  const wrong = ["Confira o e-mail. Exemplo: nome@exemplo.com"];
  expect(messages("email", "ana")).toEqual(wrong);
  expect(messages("email", "ana@exemplo")).toEqual(wrong);
});

test("senha vazia pede a senha", () => {
  expect(messages("password", "")).toEqual(["Digite sua senha."]);
});

test("a senha não é aparada: espaços contam", () => {
  const form = { email: "ana@exemplo.com", password: "  a  " };
  expect(loginSchema.parse(form).password).toBe("  a  ");
  expect(messages("password", " ")).toEqual([]);
});
