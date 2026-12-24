import { expect, test } from "vitest";
import { optionGroupSchema } from "@/lib/validations/option-group";
import { inUseByText, optionGroupFormOf, usedByText } from "./option-groups";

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
