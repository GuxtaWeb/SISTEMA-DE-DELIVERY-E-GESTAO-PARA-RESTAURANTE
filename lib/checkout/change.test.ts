import { expect, test } from "vitest";
import { suggestChange } from "./change";

test.each([
  ["quebrado", 5140, [6000, 10000]],
  ["baixo", 1490, [2000, 5000, 10000]],
  ["já redondo: a nota maior seguinte", 5000, [6000, 10000]],
  ["acima de cem", 13250, [14000, 15000, 20000]],
])("sugere notas para um total %s", (_, total, notes) => {
  expect(suggestChange(total)).toEqual(notes);
});
