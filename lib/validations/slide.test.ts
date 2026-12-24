import { describe, expect, test } from "vitest";
import { slideSchema, type SlideForm } from "./slide";

const A = "0608ed06-e3ef-58c4-8e65-062905329f5c";
const photo = { path: "banner/a.webp", width: 10, height: 10, src: "x" };
const piece = { ...photo, scale: null, rotation: null };

const form = (changes: Partial<SlideForm> = {}): SlideForm => ({
  target: "product",
  productId: A,
  categoryId: "",
  eyebrow: "Da casa",
  line1: "X-Tacho",
  line2: "",
  description: "Bom demais",
  sceneId: "brasa",
  photo: null,
  primaryLabel: "Pedir",
  secondaryLabel: "",
  ingredients: [],
  isActive: true,
  ...changes,
});

function refusal(changes: object) {
  const result = slideSchema.safeParse({ ...form(), ...changes });
  const issue = result.error?.issues[0];
  return issue && [issue.path[0], issue.message];
}

describe("slideSchema", () => {
  test("limpa as linhas e tira quebras", () => {
    expect(slideSchema.parse(form({ line1: " X\nTacho ", line2: "  " }))).toMatchObject({
      line1: "X Tacho",
      line2: "",
    });
  });

  test("os textos dos slides de demonstração continuam valendo", () => {
    expect(
      refusal({
        eyebrow: "Pizzas e petiscos",
        line1: "Cheesecake",
        line2: "de goiabada",
        description: "Cremoso, com banana, morango, mirtilo e granola. Monte o seu com até cinco complementos.",
        primaryLabel: "Escolher tamanho",
        secondaryLabel: "Ver petiscos",
        categoryId: A,
        ingredients: Array.from({ length: 6 }, () => ({ ...piece, scale: 1.3, rotation: 130 })),
      }),
    ).toBeUndefined();
  });

  test.each([
    [{ eyebrow: "" }, "eyebrow", "Escreva a etiqueta"],
    [{ eyebrow: "a".repeat(31) }, "eyebrow", "Use uma etiqueta com até 30 letras"],
    [{ line1: "\u200b" }, "line1", "Escreva o título"],
    [{ line1: "a".repeat(17) }, "line1", "Use até 16 letras por linha"],
    [{ line2: "a".repeat(17) }, "line2", "Use até 16 letras por linha"],
    [{ description: " " }, "description", "Escreva uma descrição"],
    [{ description: "a".repeat(121) }, "description", "Use uma descrição com até 120 letras"],
    [{ primaryLabel: "" }, "primaryLabel", "Escreva o texto do botão"],
    [{ primaryLabel: "a".repeat(23) }, "primaryLabel", "Use um texto com até 22 letras"],
    [{ productId: "" }, "productId", "Escolha o produto ou combo"],
    [{ target: "category" }, "categoryId", "Escolha a categoria"],
    [{ target: "category", categoryId: A }, "photo", "Envie uma foto para o slide"],
    [{ secondaryLabel: "Ver" }, "categoryId", "Escolha a categoria do segundo botão"],
    [{ categoryId: A }, "secondaryLabel", "Escreva o texto do segundo botão"],
    [{ ingredients: Array.from({ length: 7 }, () => piece) }, "ingredients", "Use até 6 ingredientes"],
  ])("recusa %#", (changes, field, message) => {
    expect(refusal(changes)).toEqual([field, message]);
  });

  test("ajuste fora do limite é recusado", () => {
    expect(refusal({ ingredients: [{ ...piece, scale: 9 }] })?.[0]).toBe("ingredients");
  });

  test("categoria sozinha ignora o produto e o segundo texto que ficaram na tela", () => {
    expect(refusal({ target: "category", categoryId: A, secondaryLabel: "x".repeat(99), photo })).toBeUndefined();
  });
});
