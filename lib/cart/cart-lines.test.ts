import { describe, expect, test } from "vitest";
import type { CartItem } from "@/types/cart";
import type { OptionGroup, Product } from "@/types/catalog";
import { describeOptions, priceCart, toCartLines } from "./cart-lines";

const size: OptionGroup = {
  id: "tamanho",
  kind: "size",
  name: "Tamanho",
  minSelect: 1,
  maxSelect: 1,
  options: [
    option({ id: "media", name: "Média" }),
    option({ id: "grande", name: "Grande", priceCents: 1500 }),
  ],
};

const extras: OptionGroup = {
  id: "adicionais",
  kind: "extra",
  name: "Adicionais",
  minSelect: 0,
  maxSelect: 4,
  options: [
    option({ id: "bacon", name: "Bacon", priceCents: 500, maxQuantity: 2 }),
    option({ id: "ovo", name: "Ovo", priceCents: 300, isAvailable: false }),
  ],
};

function option(
  changes: Partial<OptionGroup["options"][number]> & { id: string },
) {
  return {
    name: changes.id,
    priceCents: 0,
    maxQuantity: 1,
    isAvailable: true,
    image: null,
    ...changes,
  };
}

const pizza: Product = {
  id: "pizza",
  slug: "pizza",
  categoryId: "pizzas",
  name: "Pizza",
  description: "",
  sceneId: "milho",
  image: null,
  priceCents: 4000,
  promoPriceCents: 3500,
  badge: null,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  optionGroups: [size, extras],
  comboItems: [],
};

const chosen = (changes: Partial<CartItem> = {}): CartItem => ({
  productId: "pizza",
  options: [{ optionId: "grande", quantity: 1 }],
  note: "",
  quantity: 2,
  ...changes,
});

describe("toCartLines", () => {
  test("usa nome e preço do cardápio de agora", () => {
    const [line] = toCartLines([chosen()], [pizza]);

    expect(line.product.name).toBe("Pizza");
    expect(line.options).toEqual([
      { id: "grande", name: "Grande", kind: "size", priceCents: 1500, quantity: 1 },
    ]);
    expect(line.problem).toBeNull();
    // (4000 + 1500) × 2, com 500 de desconto por unidade.
    expect(line.totals).toEqual({
      subtotalCents: 11000,
      discountCents: 1000,
      totalCents: 10000,
    });
  });

  test("some com o item cujo produto saiu do cardápio", () => {
    expect(toCartLines([chosen({ productId: "antigo" })], [pizza])).toEqual([]);
  });

  test("avisa quando o produto acabou", () => {
    const [line] = toCartLines([chosen()], [{ ...pizza, isAvailable: false }]);

    expect(line.problem).toBe("unavailable");
  });

  test.each([
    ["uma opção saiu do cardápio", [{ optionId: "sumiu", quantity: 1 }]],
    [
      "uma opção acabou",
      [
        { optionId: "grande", quantity: 1 },
        { optionId: "ovo", quantity: 1 },
      ],
    ],
    ["falta a escolha obrigatória", []],
    [
      "a mesma opção passou do limite",
      [
        { optionId: "grande", quantity: 1 },
        { optionId: "bacon", quantity: 3 },
      ],
    ],
  ])("pede revisão quando %s", (_, options) => {
    const [line] = toCartLines([chosen({ options })], [pizza]);

    expect(line.problem).toBe("options_changed");
  });
});

describe("priceCart", () => {
  test("soma os itens e a taxa de entrega", () => {
    const lines = toCartLines([chosen()], [pizza]);
    // 2 pizzas de 40 reais, com 15 pelo tamanho e 5 de desconto em cada.
    expect(priceCart(lines, 800)).toEqual({
      subtotalCents: 11000,
      discountCents: 1000,
      deliveryFeeCents: 800,
      totalCents: 10800,
    });
  });

  test("item que não dá para pedir fica fora da conta", () => {
    const soldOut = { ...pizza, id: "calzone", isAvailable: false };
    const lines = toCartLines(
      [chosen(), chosen({ productId: "calzone" })],
      [pizza, soldOut],
    );
    expect(priceCart(lines, 0).totalCents).toBe(10000);
  });
});

test("describeOptions conta só o que passa de um", () => {
  const [line] = toCartLines(
    [
      chosen({
        options: [
          { optionId: "bacon", quantity: 2 },
          { optionId: "grande", quantity: 1 },
        ],
      }),
    ],
    [pizza],
  );
  expect(describeOptions(line.options)).toBe("Grande, 2 × Bacon");
  expect(describeOptions([])).toBe("");
});

test("a linha sabe em que posição do carrinho guardado ela está", () => {
  const cart = [chosen({ productId: "saiu-do-cardapio" }), chosen()];
  expect(toCartLines(cart, [pizza])[0].position).toBe(1);
});
