import { afterEach, beforeEach, expect, test, vi } from "vitest";

// As opções nascem na importação: cada caso importa de novo.
beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllEnvs());

test.each([
  ["production", true],
  ["development", false],
  ["test", false],
])("cookie da sessão em %s: secure %s", async (mode, secure) => {
  vi.stubEnv("NODE_ENV", mode);
  const { sessionCookieOptions } = await import("./session");

  expect(sessionCookieOptions).toStrictEqual({
    httpOnly: true,
    sameSite: "lax",
    secure,
  });
});
