import type { ReactElement } from "react";
import { expect, test } from "vitest";
import { SceneTitle } from "./scene-title";

/*
 * Sem DOM não há como ouvir o aviso do React (no servidor ele não confere
 * chaves), então o teste olha as chaves que o título entrega.
 */
function keys(lines: string[]) {
  const title = SceneTitle({ lines }) as ReactElement<{
    children: ReactElement[];
  }>;
  return title.props.children.map(({ key }) => key);
}

test("título com duas linhas iguais não repete chave", () => {
  expect(new Set(keys(["Tacho", "Tacho"])).size).toBe(2);
});

test("outro texto na mesma posição é outro elemento, e a animação recomeça", () => {
  expect(keys(["Tacho"])).not.toEqual(keys(["Brasa"]));
});
