import { describe, expect, test } from "vitest";
import { comboSchema, type ComboForm } from "./combo";

const A = "0608ed06-e3ef-58c4-8e65-062905329f5c";
const B = "1608ed06-e3ef-58c4-8e65-062905329f5c";

const form = (changes: Partial<ComboForm> = {}): ComboForm => ({
  name: "Combo Casal",
  description: "Dois lanches e duas bebidas",
  categoryId: A,
  photo: null,
  priceCents: 5000,
  promoPriceCents: null,
  promoStartsAt: "",
  promoEndsAt: "",
  badge: "",
  sceneId: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  items: [{ productId: A, quantity: 2 }],
  ...changes,
});

/** O primeiro erro, como `savePanel` o lê. */
function refusal(changes: object) {
  const result = comboSchema.safeParse({ ...form(), ...changes });
  const issue = result.error?.issues[0];
  return issue && [issue.path[0], issue.message];
}

describe("comboSchema", () => {
  test("limpa os textos e descarta kind e o que não é do formulário", () => {
    const input = { ...form({ name: "  Combo\nCasal " }), kind: "simple", groupIds: [] };
    expect(comboSchema.parse(input)).toEqual(form({ name: "Combo Casal" }));
  });

  test("usa os textos do combo e as regras do produto", () => {
    expect(refusal({ name: "" })).toEqual(["name", "Dê um nome ao combo"]);
    expect(refusal({ description: "" })).toEqual(["description", "Escreva uma descrição"]);
    expect(refusal({ promoPriceCents: 5000 })).toEqual([
      "promoPriceCents",
      "O preço promocional precisa ser menor que o preço",
    ]);
    expect(
      refusal({ promoPriceCents: 100, promoStartsAt: "2026-12-25T10:00", promoEndsAt: "2026-12-24T10:00" }),
    ).toEqual(["promoEndsAt", "O fim precisa ser depois do início"]);
  });

  test.each([
    [[], "Escolha ao menos um produto"],
    [Array.from({ length: 21 }, (_, i) => ({ productId: A.slice(0, -2) + String(i + 10), quantity: 1 })), "Use até 20 produtos no combo"],
    [[{ productId: A, quantity: 0 }], "Use uma quantidade de 1 a 20"],
    [[{ productId: A, quantity: 21 }], "Use uma quantidade de 1 a 20"],
    [[{ productId: A, quantity: 1.5 }], "Use uma quantidade de 1 a 20"],
    [[{ productId: A, quantity: 1 }, { productId: A, quantity: 2 }], "Há um produto repetido"],
    [[{ productId: A, quantity: 1 }, { productId: A.toUpperCase(), quantity: 1 }], "Há um produto repetido"],
  ])("recusa itens %#", (items, message) => {
    expect(refusal({ items })).toEqual(["items", message]);
  });

  test("aceita os limites", () => {
    expect(refusal({ items: [{ productId: A, quantity: 1 }, { productId: B, quantity: 20 }] })).toBeUndefined();
  });
});
