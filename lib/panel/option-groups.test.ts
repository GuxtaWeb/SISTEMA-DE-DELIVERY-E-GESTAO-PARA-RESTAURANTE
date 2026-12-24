import { expect, test } from "vitest";
import { optionGroupSchema } from "@/lib/validations/option-group";
import {
  alsoInText,
  draftOfGroup,
  hasTwoSizeGroups,
  inUseByText,
  moveOf,
  newGroupForm,
  optionGroupFormOf,
  otherUsers,
  showsSem,
  summaryText,
  usedByText,
} from "./option-groups";

test("textos de quem usa o grupo", () => {
  expect(usedByText([])).toBeNull();
  expect(usedByText(["X", "Y"])).toBe(
    "Este grupo também é usado por X e Y. A mudança vale para todos.",
  );
  expect(inUseByText(["X"])).toBe("Este grupo é usado por X. Tire-o desse produto antes.");
  expect(inUseByText(["X", "Y", "Z"])).toBe(
    "Este grupo é usado por X, Y e Z. Tire-o desses produtos antes.",
  );
});

test("o formulário leva os ids e passa no schema", () => {
  const option = {
    id: "0608ed06-e3ef-58c4-8e65-062905329f5c",
    name: "Bacon",
    priceCents: 300,
    maxQuantity: 2,
    isAvailable: false,
    photo: null,
  };
  const form = optionGroupFormOf({
    id: "g",
    name: "Extras",
    kind: "extra",
    minSelect: 0,
    maxSelect: 2,
    options: [option],
    products: [{ id: "p", name: "X" }],
  });

  expect(form).toEqual({ name: "Extras", kind: "extra", minSelect: 0, maxSelect: 2, options: [option] });
  expect(optionGroupSchema.parse(form)).toEqual(form);
});

const option = (name: string) => ({
  id: "0608ed06-e3ef-58c4-8e65-062905329f5c",
  name,
  priceCents: 0,
  maxQuantity: 1,
  isAvailable: true,
  photo: null,
});

const removal = {
  id: "g",
  name: "Tirar",
  kind: "removal" as const,
  minSelect: 0,
  maxSelect: 2,
  options: [option("Sem cebola"), option("Menos doce"), option("Semente")],
  products: [
    { id: "a", name: "X" },
    { id: "b", name: "Y" },
  ],
};

test("resumo, quem mais usa e dois tamanhos", () => {
  expect(summaryText(removal)).toBe("Até 2: Sem cebola, Menos doce, Semente");
  expect(otherUsers(removal, "a")).toEqual(["Y"]);
  expect(alsoInText(["X", "Y"])).toBe("Também em X e Y");
  expect(alsoInText([])).toBeNull();
  const size = { ...removal, kind: "size" as const };
  expect(hasTwoSizeGroups([size, removal])).toBe(false);
  expect(hasTwoSizeGroups([size, size])).toBe(true);
});

test("a retirada abre sem o “Sem ”, e o que não o tinha fica inteiro", () => {
  expect(draftOfGroup(removal).options.map(({ name }) => name)).toEqual([
    "cebola",
    "Menos doce",
    "Semente",
  ]);
  expect(showsSem("", undefined)).toBe(true);
  expect(showsSem("cebola", "Sem cebola")).toBe(true);
  expect(showsSem("Menos doce", "Menos doce")).toBe(false);
  expect(showsSem("Menos sal", "Menos doce")).toBe(true);
});

test("grupo novo de cada espécie", () => {
  expect(newGroupForm("size").name).toBe("Tamanho");
  expect(newGroupForm("removal").name).toBe("Quer tirar algo?");
  expect(newGroupForm("extra").options[0]).toMatchObject({
    id: null,
    priceCents: 0,
    maxQuantity: 1,
  });
});

test("moveOf acha quem andou, para cima ou para baixo", () => {
  const ids = ["a", "b", "c", "d"];

  expect(moveOf(ids, ids)).toBeNull();
  expect(moveOf(ids, ["b", "c", "a", "d"])).toEqual([0, 2]);
  expect(moveOf(ids, ["d", "a", "b", "c"])).toEqual([3, 0]);
  expect(moveOf(ids, ["b", "a", "c", "d"])).toEqual([0, 1]);
});
