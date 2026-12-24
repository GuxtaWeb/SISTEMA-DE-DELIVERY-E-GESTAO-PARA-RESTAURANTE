// O que o banco local não provoca: o limite de tentativas e o singular.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { SAVE_FAILED } from "@/lib/panel/save";
import { createCategory, deleteCategory } from "./actions";

const fake = vi.hoisted(() => ({ updateTag: vi.fn(), from: vi.fn() }));

vi.mock("next/cache", () => ({ updateTag: fake.updateTag }));
vi.mock("@/services/auth", () => ({ getAdmin: async () => ({ id: "u1", email: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: { from: fake.from } }),
}));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({}) }));

const form = { name: "Doces", description: "Prova", sceneId: "brasa" as const, isActive: true };
const taken = { data: null, error: { code: "23505" } };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("desiste depois de cinco endereços ocupados, sem avisar o cache", async () => {
  const insert = vi.fn<(row: { slug: string }) => object>(() => ({
    select: () => ({ single: async () => taken }),
  }));
  fake.from.mockReturnValue({ select: async () => ({ data: [], error: null }), insert });

  expect(await createCategory(form)).toEqual({ ok: false, error: SAVE_FAILED });
  expect(insert.mock.calls.map(([row]) => row.slug)).toEqual([
    "doces",
    "doces-2",
    "doces-3",
    "doces-4",
    "doces-5",
  ]);
  expect(fake.updateTag).not.toHaveBeenCalled();
});

describe("apagar com produtos dentro", () => {
  test.each([
    [1, "Há 1 produto nesta categoria. Mude-o de categoria ou apague-o antes."],
    [3, "Há 3 produtos nesta categoria. Mude-os de categoria ou apague-os antes."],
  ])("%i", async (count, error) => {
    fake.from.mockImplementation((table: string) =>
      table === "products"
        ? { select: () => ({ eq: async () => ({ count, error: null }) }) }
        : { delete: () => ({ eq: async () => ({ error: { code: "23503" } }) }) },
    );

    expect(await deleteCategory("0608ed06-e3ef-58c4-8e65-062905329f5c")).toEqual({
      ok: false,
      error,
    });
    expect(fake.updateTag).not.toHaveBeenCalled();
  });
});
