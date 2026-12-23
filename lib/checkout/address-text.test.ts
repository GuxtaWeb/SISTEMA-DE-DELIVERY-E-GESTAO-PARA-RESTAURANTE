import { expect, test } from "vitest";
import { describeAddress } from "./address-text";

const address = {
  cep: "12345100",
  street: "Rua das Flores",
  number: "120",
  neighborhood: "Centro",
  complement: "",
  reference: "",
};

test("o endereço sai em linhas, sem vírgula sobrando", () => {
  expect(describeAddress(address)).toEqual([
    "Rua das Flores, 120",
    "Centro, 12345-100",
  ]);
});

test("complemento e referência entram quando existem", () => {
  expect(
    describeAddress({
      ...address,
      complement: "Apto 32",
      reference: "Portão azul",
    }),
  ).toEqual(["Rua das Flores, 120, Apto 32", "Centro, 12345-100", "Portão azul"]);
});

test("pela metade, mostra só o que já tem", () => {
  expect(
    describeAddress({ ...address, street: "", number: "", cep: "" }),
  ).toEqual(["Centro"]);
});
