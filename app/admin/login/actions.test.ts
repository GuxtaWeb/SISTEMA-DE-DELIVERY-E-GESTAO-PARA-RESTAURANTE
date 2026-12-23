import { beforeEach, expect, test, vi } from "vitest";
import { login } from "./actions";

const signIn = vi.hoisted(() => vi.fn());
vi.mock("@/services/auth", () => ({ signIn }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));

const password = "senha-de-teste";

const send = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return login("", form);
};

beforeEach(() => signIn.mockReset());

test.each([
  [{}, "Diga seu e-mail."],
  [{ email: "nome", password }, "Confira o e-mail. Exemplo: nome@exemplo.com"],
  [{ email: "nome@exemplo.com" }, "Digite sua senha."],
])("campo inválido não gasta tentativa", async (fields, message) => {
  expect(await send(fields as Record<string, string>)).toBe(message);
  expect(signIn).not.toHaveBeenCalled();
});

test("entrou: vai sempre para /admin, ignorando o que vier a mais", async () => {
  signIn.mockResolvedValue("ok");

  await expect(
    send({
      email: " nome@exemplo.com ",
      password,
      next: "https://fora.exemplo",
    }),
  ).rejects.toThrow(/^redirect \/admin$/);
  expect(signIn).toHaveBeenCalledWith({ email: "nome@exemplo.com", password });
});

test.each([
  ["mismatch", "E-mail ou senha não conferem."],
  ["blocked", "Muitas tentativas. Espere 15 minutos e tente de novo."],
  ["closed", "A entrada do painel não está ligada."],
  [
    "unavailable",
    "Não foi possível conferir agora. Tente de novo daqui a pouco.",
  ],
])("%s vira texto, sem a senha", async (result, message) => {
  signIn.mockResolvedValue(result);
  const answer = await send({ email: "nome@exemplo.com", password });

  expect(answer).toBe(message);
  expect(answer).not.toContain(password);
});
