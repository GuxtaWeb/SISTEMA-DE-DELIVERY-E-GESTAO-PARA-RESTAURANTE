import { expect, test } from "vitest";
import { lettersLeft } from "./letters-left";

test("o contador só aparece perto do fim", () => {
  expect(lettersLeft(10)).toBeNull();
  expect(lettersLeft(10, 100)).toBeNull();
  expect(lettersLeft(80, 100)).toEqual({ count: 20, text: "Faltam 20 letras" });
  expect(lettersLeft(450, 500)?.count).toBe(50);
  expect(lettersLeft(99, 100)?.text).toBe("Falta 1 letra");
  expect(lettersLeft(120, 100)?.text).toBe("Chegou no limite");
});
