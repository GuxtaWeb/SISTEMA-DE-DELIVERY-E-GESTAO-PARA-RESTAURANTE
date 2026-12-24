// O que o teste do banco não provoca: rede fora e consulta que falha.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { confirmPhoto, removeOldPhoto } from "./photos";

const id = "00000000-0000-4000-8000-000000000001";
const path = `produtos/${id}.webp`;
const photo = { path, width: 1, height: 1 };

const download = vi.fn();
const remove = vi.fn();
const answer = vi.fn();
const query = { eq: () => answer(), contains: () => answer() };
const supabase = {
  storage: { from: () => ({ download, remove }) },
  from: () => ({ select: () => query }),
} as unknown as Parameters<typeof removeOldPhoto>[0];

const log = vi.spyOn(console, "error").mockImplementation(() => {});

beforeEach(() => {
  vi.clearAllMocks();
  answer.mockResolvedValue({ count: 0, error: null });
  remove.mockResolvedValue({ data: [], error: null });
});

describe("conferir a foto", () => {
  test("falha que não é 'não achei' lança", async () => {
    download.mockResolvedValue({
      data: null,
      error: { name: "StorageUnknownError", message: "fetch failed" },
    });

    await expect(
      confirmPhoto(supabase, "produtos", photo, null),
    ).rejects.toMatchObject({ name: "StorageUnknownError" });
  });

  test("a que já estava não é baixada", async () => {
    const old = { ...photo, path: "products/feijoada.webp" };

    expect(await confirmPhoto(supabase, "produtos", old, old.path)).toBeNull();
    expect(await confirmPhoto(supabase, "produtos", null, path)).toBeNull();
    expect(download).not.toHaveBeenCalled();
  });
});

describe("apagar a foto antiga", () => {
  test("sem ninguém usando, apaga", async () => {
    await removeOldPhoto(supabase, path, null);

    expect(remove).toHaveBeenCalledWith([path]);
  });

  test.each([
    ["a consulta falha", { count: null, error: { code: "57014" } }],
    ["a contagem não veio", { count: null, error: null }],
    ["alguém usa", { count: 1, error: null }],
  ])("se %s, fica", async (_, last) => {
    for (let i = 0; i < 5; i++) {
      answer.mockResolvedValueOnce({ count: 0, error: null });
    }
    answer.mockResolvedValueOnce(last);

    await removeOldPhoto(supabase, path, null);

    expect(remove).not.toHaveBeenCalled();
  });

  test("falha ao apagar não lança, e só o código é registrado", async () => {
    remove.mockResolvedValue({
      data: null,
      error: { statusCode: "500", message: `não apagou ${path}` },
    });

    await expect(removeOldPhoto(supabase, path, null)).resolves.toBeUndefined();
    expect(log.mock.calls).toEqual([
      ["Não foi possível apagar a foto antiga.", { code: "500" }],
    ]);
  });
});
