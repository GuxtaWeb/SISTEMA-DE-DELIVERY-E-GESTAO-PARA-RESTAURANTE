import { expect, test } from "vitest";
import { SAVE_FAILED, trySave } from "./save";

test("a resposta da ação passa como veio", async () => {
  const answer = { ok: false as const, error: "Dê um nome.", field: "name" };

  expect(await trySave(async () => answer)).toBe(answer);
});

test("chamada que lança vira aviso, e não perde a tela", async () => {
  const broken = async () => {
    throw new TypeError("Failed to fetch");
  };

  expect(await trySave(broken)).toEqual({ ok: false, error: SAVE_FAILED });
});
