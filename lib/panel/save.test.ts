import { expect, test } from "vitest";
import { failedChange, NO_ANSWER, NO_ANSWER_NEW, SAVE_FAILED, trySave } from "./save";

test("a resposta da ação passa como veio", async () => {
  const answer = { ok: false as const, error: "Dê um nome.", field: "name" };

  expect(await trySave(async () => answer)).toBe(answer);
});

test("chamada que lança vira aviso, sem afirmar que não salvou", async () => {
  const broken = async () => {
    throw new TypeError("Failed to fetch");
  };

  expect(await trySave(broken)).toEqual({ ok: false, error: NO_ANSWER });
  expect(await trySave(broken, NO_ANSWER_NEW)).toEqual({
    ok: false,
    error: NO_ANSWER_NEW,
  });
  expect(NO_ANSWER + NO_ANSWER_NEW).not.toContain("Não deu para salvar");
});

test("sem resposta, a lista não afirma que não mudou", () => {
  expect(failedChange("X não mudou.", SAVE_FAILED)).toBe(`X não mudou. ${SAVE_FAILED}`);
  expect(failedChange("X não mudou.", NO_ANSWER)).toBe(NO_ANSWER);
});
