import { describe, expect, test } from "vitest";
import { optionGroupSchema, withSem, type OptionGroupForm } from "./option-group";

type Option = OptionGroupForm["options"][number];

const option = (changes: Partial<Option> = {}): Option => ({
  id: null,
  name: "Bacon",
  priceCents: 300,
  maxQuantity: 2,
  isAvailable: true,
  photo: null,
  ...changes,
});

const form = (changes: Partial<OptionGroupForm> = {}): OptionGroupForm => ({
  name: "Adicionais",
  kind: "extra",
  minSelect: 0,
  maxSelect: 3,
  options: [option()],
  ...changes,
});

/** O primeiro erro: caminho e texto. */
function refusal(changes: object) {
  const issue = optionGroupSchema.safeParse({ ...form(), ...changes }).error?.issues[0];
  return issue && [issue.path.join("."), issue.message];
}

test("withSem", () => {
  expect(withSem("  cebola ")).toBe("Sem cebola");
  expect(withSem("SEM  picles")).toBe("Sem picles");
  expect(withSem("sem")).toBe("Sem");
  expect(withSem("Semente")).toBe("Sem Semente");
});

describe("optionGroupSchema", () => {
  test("tamanho: uma escolha, uma de cada, e o menor de graça", () => {
    const options = [
      option({ name: "P", priceCents: 0, maxQuantity: 5 }),
      option({ name: "G", priceCents: 500, maxQuantity: Number.NaN }),
    ];
    const sent = form({ kind: "size", minSelect: 0, maxSelect: Number.NaN, options });

    expect(optionGroupSchema.parse(sent)).toMatchObject({
      minSelect: 1,
      maxSelect: 1,
      options: [{ maxQuantity: 1 }, { maxQuantity: 1 }],
    });
    expect(refusal({ kind: "size", options: [option({ priceCents: 100 })] })).toEqual([
      "options.0.priceCents",
      "Deixe o menor tamanho em R$ 0,00: ele é o preço do produto",
    ]);
  });

  test("retirada: tudo opcional e de graça, sem mexer no nome", () => {
    const options = [option({ name: "Menos doce", priceCents: Number.NaN }), option({ name: "Gelo" })];

    expect(optionGroupSchema.parse(form({ kind: "removal", minSelect: 2, options }))).toMatchObject({
      minSelect: 0,
      maxSelect: 2,
      options: [
        { name: "Menos doce", priceCents: 0, maxQuantity: 1 },
        { name: "Gelo", priceCents: 0, maxQuantity: 1 },
      ],
    });
    expect(refusal({ kind: "removal", options: [option({ name: " sem " })] })?.[0]).toBe(
      "options.0.name",
    );
  });

  test.each([
    [{ name: "" }, "name"],
    [{ name: "a".repeat(41) }, "name"],
    [{ kind: "outra" }, "kind"],
    [{ options: [] }, "options"],
    [{ options: Array.from({ length: 31 }, (_, i) => option({ name: `${i}` })) }, "options"],
    [{ options: [option({ name: "" })] }, "options.0.name"],
    [{ options: [option({ priceCents: -1 })] }, "options.0.priceCents"],
    [{ options: [option({ priceCents: Number.NaN })] }, "options.0.priceCents"],
    [{ options: [option({ maxQuantity: 21 })] }, "options.0.maxQuantity"],
    [{ minSelect: 21, maxSelect: 25 }, "minSelect"],
    [{ minSelect: Number.NaN }, "minSelect"],
    [{ maxSelect: 0 }, "maxSelect"],
    [{ minSelect: 2, maxSelect: 1 }, "maxSelect"],
  ])("recusa %j", (changes, path) => {
    expect(refusal(changes)?.[0]).toBe(path);
  });

  test("o mínimo precisa ser alcançável", () => {
    expect(refusal({ minSelect: 3, maxSelect: 3 })).toEqual([
      "minSelect",
      "As opções não chegam a 3 escolhas",
    ]);
    expect(refusal({ minSelect: 2, maxSelect: 3 })).toBeUndefined();
  });

  test("nome e id repetidos apontam o item repetido", () => {
    const names = (first: string, second: string) => [
      option({ name: first }),
      option({ name: second }),
    ];
    expect(refusal({ options: names("Açaí", "ACAI") })).toEqual([
      "options.1.name",
      "Há duas opções chamadas “ACAI”",
    ]);
    expect(refusal({ kind: "removal", options: names("cebola", "Sem Cebola") })?.[0]).toBe(
      "options.1.name",
    );
    expect(refusal({ options: names("🍔", "🍟") })).toBeUndefined();

    const id = "0608ed06-e3ef-58c4-8e65-062905329f5c";
    const twice = [option({ id, name: "A" }), option({ id, name: "B" })];
    expect(refusal({ options: twice })?.[0]).toBe("options.1.id");
  });
});
