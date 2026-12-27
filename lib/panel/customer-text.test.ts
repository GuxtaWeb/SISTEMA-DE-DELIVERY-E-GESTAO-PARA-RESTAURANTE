import { expect, test } from "vitest";
import {
  addressText,
  foundText,
  formatDay,
  openOrdersText,
  orderCountText,
  pageCount,
} from "./customer-text";

test.each([
  [0, "Nenhum pedido"],
  [1, "1 pedido"],
  [3, "3 pedidos"],
  [1234, "1.234 pedidos"],
])("%i pedidos", (count, text) => expect(orderCountText(count)).toBe(text));

test("o dia é o do fuso do restaurante, não o da máquina", () => {
  expect(formatDay("2026-12-25T02:00:00Z", "America/Sao_Paulo")).toBe(
    "24/12/2026",
  );
});

test.each([
  [0, "", 1, ""],
  [0, "x", 1, "Nenhum cliente achado."],
  [1, "", 1, "1 cliente"],
  [1, "x", 1, "1 cliente achado"],
  [3, "x", 1, "3 clientes achados"],
  [45, "", 2, "45 clientes, página 2 de 3"],
  [1234, "", 1, "1.234 clientes, página 1 de 62"],
  [20020, "x", 1001, "20.020 clientes achados, página 1.001 de 1.001"],
])("total %i, busca %j, página %i", (total, search, page, text) => {
  expect(foundText(total, search, page)).toBe(text);
});

test("sem ninguém ainda há uma página", () => {
  expect([0, 20, 21].map(pageCount)).toEqual([1, 1, 2]);
});

test("o endereço por extenso, com e sem o que é opcional", () => {
  const address = {
    cep: "01001000",
    street: "Praça da Sé",
    number: "1",
    neighborhood: "Sé",
    complement: "",
    reference: "",
  };

  expect(addressText(address)).toBe("Praça da Sé, 1, Sé, CEP 01001-000");
  expect(
    addressText({ ...address, complement: "apto 2", reference: "a igreja" }),
  ).toBe("Praça da Sé, 1, apto 2, Sé, CEP 01001-000. Referência: a igreja");
});

test("a recusa diz quais pedidos ainda estão em andamento", () => {
  expect(openOrdersText([12])).toBe(
    "O pedido 12 está em andamento. Conclua ou cancele esse pedido antes de apagar.",
  );
  expect(openOrdersText([12, 15, 18])).toContain("Os pedidos 12, 15 e 18 estão");
});
