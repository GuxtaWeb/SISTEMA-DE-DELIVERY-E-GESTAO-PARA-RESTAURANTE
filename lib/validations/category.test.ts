import { describe, expect, test } from "vitest";
import { demoCatalog } from "@/services/demo/catalog";
import {
  CATEGORY_DESCRIPTION_MAX,
  CATEGORY_NAME_MAX,
  categorySchema,
} from "./category";

const form = {
  name: "Lanches",
  description: "Carne na chapa",
  sceneId: "brasa",
  isActive: true,
};

const firstError = (changes: object) => {
  const { error } = categorySchema.safeParse({ ...form, ...changes });
  return [error?.issues[0].path[0], error?.issues[0].message];
};

test("limpa o texto e descarta chave a mais", () => {
  const typed = { ...form, name: "  Lan\nches\u0000 ", slug: "outro", id: "x" };

  expect(categorySchema.parse(typed)).toEqual({ ...form, name: "Lan ches" });
});

describe("recusa com frase de dono", () => {
  test.each([
    ["name", "", "Dê um nome à categoria"],
    ["name", " \n\t ", "Dê um nome à categoria"],
    ["name", null, "Dê um nome à categoria"],
    ["description", "  ", "Escreva uma frase curta"],
    ["sceneId", "neve", "Escolha o visual"],
    ["sceneId", undefined, "Escolha o visual"],
  ])("%s = %j", (field, value, message) => {
    expect(firstError({ [field]: value })).toEqual([field, message]);
  });

  test.each([
    ["name", CATEGORY_NAME_MAX],
    ["description", CATEGORY_DESCRIPTION_MAX],
  ])("%s até %i", (field, max) => {
    expect(categorySchema.safeParse({ ...form, [field]: "a".repeat(max) }).success).toBe(true);
    expect(firstError({ [field]: "a".repeat(max + 1) })[0]).toBe(field);
  });

  test("aparece no cardápio é sim ou não", () => {
    expect(firstError({ isActive: "false" })[0]).toBe("isActive");
  });
});

test("a demonstração cabe nos limites", () => {
  for (const category of demoCatalog.categories) {
    expect(categorySchema.safeParse({ ...category, isActive: true }).success, category.name).toBe(true);
  }
});
