import { expect, test } from "vitest";
import { customerPageSchema, customerQuerySchema } from "./customers";

test("a busca vem aparada", () => {
  expect(customerQuerySchema.parse({ busca: "  Ana  ", pagina: 2 })).toEqual({
    busca: "Ana",
    pagina: 2,
  });
});

test.each([
  { busca: "a".repeat(81), pagina: 1 },
  { busca: "", pagina: 0 },
  { busca: "", pagina: 1.5 },
  { busca: "", pagina: 10_001 },
  { busca: "", pagina: "1" },
  { busca: 1, pagina: 1 },
  { pagina: 1 },
  null,
])("entrada inválida (%j) é recusada", (input) => {
  expect(customerQuerySchema.safeParse(input).success).toBe(false);
});

test.each([
  ["2", 2],
  [undefined, 1],
  ["0", 1],
  ["-1", 1],
  ["1.5", 1],
  ["1e3", 1],
  ["abc", 1],
  ["99999", 1],
  [["2", "3"], 1],
])("a página do endereço %j vale %i", (value, page) => {
  expect(customerPageSchema.parse(value)).toBe(page);
});
