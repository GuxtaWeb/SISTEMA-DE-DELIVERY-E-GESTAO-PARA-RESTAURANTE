import { describe, expect, test } from "vitest";
import { z } from "zod";
import { parseList, photoUrl, sortRows, toPicture } from "./shared-rows";

const base = "https://exemplo.supabase.co";
const folder = `${base}/storage/v1/object/public/cardapio`;

const photo = (changes = {}) => ({
  image_path: "lanches/x.webp",
  image_width: 800,
  image_height: 600,
  ...changes,
});

const none = { image_path: null, image_width: null, image_height: null };

describe("endereço da foto", () => {
  test("aponta para a pasta pública do cardápio", () => {
    expect(photoUrl(base, "lanches/x.webp")).toBe(`${folder}/lanches/x.webp`);
  });

  test("com barra no final dá o mesmo endereço", () => {
    expect(photoUrl(`${base}/`, "x.webp")).toBe(photoUrl(base, "x.webp"));
  });

  test("protege espaço, acento, # e ? sem perder as pastas", () => {
    expect(photoUrl(base, "do dia/pão #1?.webp")).toBe(
      `${folder}/do%20dia/p%C3%A3o%20%231%3F.webp`,
    );
  });
});

describe("foto da linha", () => {
  const read = (row: Parameters<typeof toPicture>[1]) =>
    toPicture("products", row, "x-tacho", base);

  test("com os três campos vira imagem", () => {
    expect(read(photo())).toStrictEqual({
      src: `${folder}/lanches/x.webp`,
      width: 800,
      height: 600,
    });
  });

  test("sem nenhum dos três é null", () => {
    expect(read(none)).toBeNull();
  });

  test.each(["image_path", "image_width", "image_height"])(
    "sem %s é erro que diz a tabela, o campo e a linha",
    (field) => {
      expect(() => read(photo({ [field]: null }))).toThrow(
        `products.${field} (linha x-tacho)`,
      );
    },
  );

  test.each(["image_path", "image_width", "image_height"])(
    "só com %s também é erro",
    (field) => {
      const full: Record<string, unknown> = photo();

      expect(() => read({ ...none, [field]: full[field] })).toThrow(
        "products.image_",
      );
    },
  );
});

describe("ordenação", () => {
  const row = (id: string, sort_order: number, created_at: string) => ({
    id,
    sort_order,
    created_at,
  });

  const rows = [
    row("d", 2, "2026-01-01T00:00:00+00:00"),
    row("c", 1, "2026-01-01T00:00:00.5+00:00"),
    row("a", 1, "2026-01-01T00:00:00+00:00"),
    row("b", 1, "2026-01-01T00:00:00+00:00"),
  ];

  test("pela ordem, depois pela criação, depois pela chegada", () => {
    expect(sortRows(rows).map(({ id }) => id)).toEqual(["a", "b", "c", "d"]);
  });

  test("não mexe na lista recebida", () => {
    sortRows(rows);

    expect(rows.map(({ id }) => id)).toEqual(["d", "c", "a", "b"]);
  });
});

describe("lista em Json", () => {
  const item = z.strictObject({ name: z.string() });
  const read = (list: Parameters<typeof parseList>[1]) =>
    parseList(item, list, "tabela.campo", "linha-1");

  test("devolve os itens conferidos", () => {
    expect(read([{ name: "a" }])).toStrictEqual([{ name: "a" }]);
  });

  test.each([null, "[]", { name: "a" }, 1])(
    "o que não é lista é erro: %j",
    (value) => {
      expect(() => read(value)).toThrow(
        "tabela.campo (linha linha-1): precisa ser uma lista",
      );
    },
  );

  test.each([
    ["item de outro tipo", "b"],
    ["campo de outro tipo", { name: 1 }],
    ["chave a mais", { name: "b", extra: true }],
    ["chave a menos", {}],
  ])("%s é erro que diz a posição", (_, wrong) => {
    expect(() => read([{ name: "a" }, wrong])).toThrow(
      "tabela.campo (linha linha-1): item 2 da lista fora do formato",
    );
  });
});
