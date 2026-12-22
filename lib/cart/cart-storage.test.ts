import { describe, expect, test } from "vitest";
import type { Cart } from "@/types/cart";
import { parseCart, serializeCart } from "./cart-storage";

const cart: Cart = [
  {
    productId: "pizza-calabresa",
    options: [{ optionId: "pizza-grande", quantity: 1 }],
    note: "Sem cebola",
    quantity: 2,
  },
];

describe("carrinho guardado no aparelho", () => {
  test("volta igual depois de recarregar", () => {
    expect(parseCart(serializeCart(cart))).toEqual(cart);
  });

  test("começa vazio quando não há nada guardado", () => {
    expect(parseCart(null)).toEqual([]);
  });

  test.each([
    ["texto que não é JSON", "{quebrado"],
    ["outro formato", JSON.stringify({ version: 1, items: "nada" })],
    ["versão desconhecida", JSON.stringify({ version: 99, items: cart })],
    ["valor nulo", "null"],
  ])("começa vazio com %s", (_, stored) => {
    expect(parseCart(stored)).toEqual([]);
  });

  test("descarta só os itens estragados", () => {
    const stored = JSON.stringify({
      version: 1,
      items: [
        { productId: 7, options: [], note: "", quantity: 1 },
        { ...cart[0], quantity: -3 },
        { ...cart[0], quantity: 1.5 },
        { ...cart[0], options: [{ optionId: "x", quantity: "2" }] },
        cart[0],
      ],
    });

    expect(parseCart(stored)).toEqual(cart);
  });

  test("corta quantidade e observação que alguém aumentou à mão", () => {
    const [item] = parseCart(
      JSON.stringify({
        version: 1,
        items: [{ ...cart[0], quantity: 5000, note: "a".repeat(9000) }],
      }),
    );

    expect(item.quantity).toBe(20);
    expect(item.note).toHaveLength(140);
  });
});
