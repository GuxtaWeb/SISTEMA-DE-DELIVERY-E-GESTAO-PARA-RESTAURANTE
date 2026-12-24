import { describe, expect, test } from "vitest";
import { isUploadedPath, PHOTO_MISSING, photoSchema } from "./photo";

const id = "00000000-0000-4000-8000-000000000001";
const photo = { path: `produtos/${id}.webp`, width: 1600, height: 1200 };

describe("a foto que vem com o cadastro", () => {
  test.each([
    photo.path,
    // Da demonstração: já gravada, quem decide é `confirmPhoto`.
    "products/feijoada.webp",
  ])("%s passa, sem o que sobrar", (path) => {
    const sent = { ...photo, path, src: "http://x" };

    expect(photoSchema.parse(sent)).toEqual({ ...photo, path });
  });

  test.each([
    "",
    "../produtos/a.webp",
    "produtos/../a.webp",
    "produtos/./a.webp",
    "/produtos/a.webp",
    "produtos//a.webp",
    "produtos\\a.webp",
    "produtos/a\n.webp",
    `produtos/${"a".repeat(200)}.webp`,
  ])("caminho %j é recusado em português", (path) => {
    const result = photoSchema.safeParse({ ...photo, path });

    expect(result.error?.issues[0].message).toBe(PHOTO_MISSING);
  });

  test.each([0, -1, 1.5, 20001, "10", null])("medida %j é recusada", (size) => {
    for (const side of ["width", "height"]) {
      const result = photoSchema.safeParse({ ...photo, [side]: size });
      expect(result.error?.issues[0].message).toBe(PHOTO_MISSING);
    }
  });
});

describe("o caminho que o servidor gera", () => {
  test.each(["produtos", "opcoes", "banner", "marca"] as const)(
    "%s, nas três extensões",
    (folder) => {
      for (const extension of ["webp", "jpg", "png"]) {
        const path = `${folder}/${id}.${extension}`;
        expect(isUploadedPath(path)).toBe(true);
        expect(isUploadedPath(path, folder)).toBe(true);
      }
    },
  );

  test.each([
    "products/feijoada.webp",
    "produtos/feijoada.webp",
    `outra/${id}.webp`,
    `produtos/${id}.svg`,
    `produtos/${id}.jpeg`,
    `produtos/sub/${id}.webp`,
    `produtos/${id}.webp/x`,
    `x/produtos/${id}.webp`,
    `produtos/${id}.webp\n`,
  ])("%j não é", (path) => {
    expect(isUploadedPath(path)).toBe(false);
  });

  test("de outra pasta não serve para esta", () => {
    expect(isUploadedPath(photo.path, "banner")).toBe(false);
  });
});
