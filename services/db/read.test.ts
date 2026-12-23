import { describe, expect, test, vi } from "vitest";
import { readAll, retryOnce } from "./read";

type Page = {
  data: number[] | null;
  count: number | null;
  error: { message: string; code?: string } | null;
  status: number;
};

const page = (data: number[] | null, count: number | null): Page => ({
  data,
  count,
  error: null,
  status: 200,
});

/** Cada chamada devolve a próxima página e anota o trecho pedido. */
function pages(...list: Page[]) {
  const ranges: [number, number][] = [];
  const query = () => ({
    range: async (from: number, to: number) => {
      ranges.push([from, to]);
      return list[ranges.length - 1];
    },
  });
  return { query, ranges };
}

describe("readAll", () => {
  test.each([
    ["tabela vazia", [page([], 0)], []],
    ["uma página", [page([1, 2], 2)], [1, 2]],
    // O servidor manda menos que o pedido: segue de onde parou.
    [
      "várias páginas",
      [page([1, 2], 5), page([3, 4], 5), page([5], 5)],
      [1, 2, 3, 4, 5],
    ],
  ])("%s", async (_, list, rows) => {
    const { query, ranges } = pages(...list);

    expect(await readAll("products", query)).toEqual(rows);
    expect(ranges).toHaveLength(list.length);
  });

  test("pede o trecho seguinte ao que já veio", async () => {
    const { query, ranges } = pages(page([1, 2], 3), page([3], 3));
    await readAll("products", query);

    expect(ranges).toEqual([
      [0, 999],
      [2, 1001],
    ]);
  });

  test.each([
    ["a contagem muda", [page([1], 3), page([2], 4)]],
    ["sem contagem", [page([1], null)]],
    ["página vazia antes do fim", [page([1], 2), page([], 2)]],
    ["sem linhas", [page(null, 0)]],
    ["veio mais do que a contagem", [page([1, 2], 1)]],
  ])("lista cortada não passa: %s", async (_, list) => {
    const { query } = pages(...list);

    await expect(readAll("products", query)).rejects.toThrow(/products/);
  });

  test("o erro do Supabase leva a tabela e a mensagem", async () => {
    const { query } = pages({
      ...page(null, null),
      error: { message: "permission denied", code: "42501" },
      status: 401,
    });

    await expect(readAll("products", query)).rejects.toThrow(
      /products.*401.*permission denied/,
    );
  });

  test("resposta que não é JSON não vai para a mensagem", async () => {
    const { query } = pages({
      ...page(null, null),
      error: { message: "<html>exemplo.supabase.co</html>" },
      status: 502,
    });

    await expect(readAll("products", query)).rejects.toThrow(
      /^Não deu para ler products \(status 502\): resposta que não é JSON$/,
    );
  });
});

describe("retryOnce", () => {
  test("deu certo: lê uma vez", async () => {
    const read = vi.fn().mockResolvedValue("ok");

    expect(await retryOnce(read)).toBe("ok");
    expect(read).toHaveBeenCalledTimes(1);
  });

  test("falhou: lê de novo do começo", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(new Error("primeira"))
      .mockResolvedValue("ok");

    expect(await retryOnce(read)).toBe("ok");
  });

  test("a segunda falha sobe", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(new Error("primeira"))
      .mockRejectedValue(new Error("segunda"));

    await expect(retryOnce(read)).rejects.toThrow("segunda");
    expect(read).toHaveBeenCalledTimes(2);
  });
});
