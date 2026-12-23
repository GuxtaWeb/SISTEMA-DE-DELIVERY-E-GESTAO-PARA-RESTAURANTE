import { expect, test } from "vitest";
import { applyMask } from "./apply-mask";
import { maskPhone } from "./masks";

/** O campo depois da tecla. "|" marca onde o cursor está. */
function type(marked: string) {
  const input = {
    value: marked.replace("|", ""),
    selectionStart: marked.indexOf("|"),
    setSelectionRange(start: number) {
      this.selectionStart = start;
    },
  };
  applyMask(input, maskPhone);
  const { value, selectionStart } = input;
  return `${value.slice(0, selectionStart)}|${value.slice(selectionStart)}`;
}

test.each([
  ["digitando no fim, o cursor segue no fim", "(11) 912345|", "(11) 9123-45|"],
  ["apagando no meio, ele fica onde estava", "(11) 9|2345-678", "(11) 9|234-5678"],
  ["entrando no meio, ele passa do número novo", "(110|) 2345-678", "(11) 0|234-5678"],
])("%s", (_, before, after) => {
  expect(type(before)).toBe(after);
});
