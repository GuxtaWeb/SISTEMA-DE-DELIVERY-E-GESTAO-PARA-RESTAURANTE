import { expect, test } from "vitest";
import { attempt } from "./attempt";

test("a resposta da ação passa como veio", async () => {
  const answer = { ok: false, error: "Sua entrada venceu" } as const;

  await expect(attempt(async () => answer)).resolves.toBe(answer);
});

test("a ação que rejeita vira erro na tela", async () => {
  const result = await attempt(async () => {
    throw new TypeError("Failed to fetch");
  });

  expect(result).toMatchObject({
    ok: false,
    error: expect.stringContaining("Confira a internet"),
  });
});
