import { describe, expect, test } from "vitest";
import type { CartItem } from "@/types/cart";
import {
  addItem,
  countItems,
  findToEdit,
  itemKey,
  MAX_QUANTITY,
  removeItem,
  removeMissing,
  removeOrdered,
  replaceItem,
  setQuantity,
} from "./cart";

const burger = (changes: Partial<CartItem> = {}): CartItem => ({
  productId: "x-tacho",
  options: [],
  note: "",
  quantity: 1,
  ...changes,
});

describe("itemKey", () => {
  test("ignora a ordem em que as opções foram marcadas", () => {
    const bacon = { optionId: "bacon", quantity: 1 };
    const egg = { optionId: "ovo", quantity: 2 };

    expect(itemKey(burger({ options: [bacon, egg] }))).toBe(
      itemKey(burger({ options: [egg, bacon] })),
    );
  });

  test("ignora a quantidade do item", () => {
    expect(itemKey(burger({ quantity: 3 }))).toBe(itemKey(burger()));
  });

  test("separa pedidos com observação diferente", () => {
    expect(itemKey(burger({ note: "Bem passado" }))).not.toBe(
      itemKey(burger()),
    );
  });
});

describe("addItem", () => {
  test("soma ao item igual em vez de criar outra linha", () => {
    const cart = addItem([burger({ quantity: 2 })], burger());

    expect(cart).toEqual([burger({ quantity: 3 })]);
  });

  test("cria outra linha quando as opções mudam", () => {
    const withBacon = burger({ options: [{ optionId: "bacon", quantity: 1 }] });

    expect(addItem([burger()], withBacon)).toEqual([burger(), withBacon]);
  });

  test("para no limite por item", () => {
    const cart = addItem([burger({ quantity: MAX_QUANTITY })], burger());

    expect(cart).toEqual([burger({ quantity: MAX_QUANTITY })]);
  });
});

describe("replaceItem", () => {
  const juice = burger({ productId: "limonada" });

  test("troca as escolhas e mantém o lugar na lista", () => {
    const edited = burger({ note: "Sem gelo", quantity: 2 });
    const cart = replaceItem([burger(), juice], itemKey(burger()), edited);

    expect(cart).toEqual([edited, juice]);
  });

  test("junta quando a edição fica igual a outra linha", () => {
    const withNote = burger({ note: "Bem passado", quantity: 2 });
    const cart = replaceItem(
      [withNote, juice, burger()],
      itemKey(withNote),
      burger({ quantity: 2 }),
    );

    expect(cart).toEqual([burger({ quantity: 3 }), juice]);
  });

  test("acrescenta se a linha original já saiu do carrinho", () => {
    expect(replaceItem([juice], "sumiu", burger())).toEqual([juice, burger()]);
  });
});

describe("setQuantity", () => {
  test("muda a quantidade da linha", () => {
    expect(setQuantity([burger()], itemKey(burger()), 4)).toEqual([
      burger({ quantity: 4 }),
    ]);
  });

  test("zero tira a linha", () => {
    expect(setQuantity([burger()], itemKey(burger()), 0)).toEqual([]);
  });

  test("não passa do limite", () => {
    const [item] = setQuantity([burger()], itemKey(burger()), 999);

    expect(item.quantity).toBe(MAX_QUANTITY);
  });
});

test("removeItem tira só a linha pedida", () => {
  const juice = burger({ productId: "limonada" });

  expect(removeItem([burger(), juice], itemKey(burger()))).toEqual([juice]);
});

describe("removeMissing", () => {
  const products = [{ id: "x-tacho" }];

  test("tira o que saiu do cardápio", () => {
    const gone = burger({ productId: "sumiu", quantity: 3 });

    expect(removeMissing([gone, burger()], products)).toEqual([burger()]);
  });

  test("devolve o mesmo carrinho quando não há o que tirar", () => {
    const cart = [burger()];

    expect(removeMissing(cart, products)).toBe(cart);
  });
});

test("countItems soma as quantidades", () => {
  expect(countItems([burger({ quantity: 2 }), burger({ note: "x" })])).toBe(3);
});

describe("findToEdit", () => {
  const cart = [burger(), burger({ productId: "coxinha", note: "sem sal" })];

  test("acha o item pela posição que veio no endereço", () => {
    expect(findToEdit(cart, "1", "coxinha")).toBe(cart[1]);
  });

  test("não abre o item de outro produto", () => {
    expect(findToEdit(cart, "0", "coxinha")).toBeNull();
  });

  test("endereço sem posição, ou com uma que não existe, é item novo", () => {
    for (const position of [null, "", "9", "-1", "1.5", "x"]) {
      expect(findToEdit(cart, position, "coxinha")).toBeNull();
    }
  });
});

describe("removeOrdered", () => {
  test("tira só o que foi no pedido; o que entrou depois fica", () => {
    const cart = [burger({ quantity: 3 }), burger({ note: "sem sal" })];

    expect(removeOrdered(cart, [burger({ quantity: 2 })])).toEqual([
      burger({ quantity: 1 }),
      burger({ note: "sem sal" }),
    ]);
  });

  test("o que foi inteiro sai, e o que já não está não faz falta", () => {
    const soda = burger({ productId: "suco" });
    const cart = [burger(), soda];

    expect(removeOrdered(cart, [burger({ quantity: 5 })])).toEqual([soda]);
  });
});
