import { beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { SAVE_FAILED, SESSION_EXPIRED } from "@/lib/panel/save";
import { INVALID_INPUT, savePanel } from "./panel-save";

const fake = vi.hoisted(() => ({ getAdmin: vi.fn(), createClient: vi.fn() }));

vi.mock("@/services/auth", () => ({ getAdmin: fake.getAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: fake.createClient }));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({ url: "https://exemplo.supabase.co" }),
}));

const schema = z.object({
  name: z.string().min(1, "Dê um nome."),
  items: z.array(z.object({ price: z.number() })),
});
const input = { name: "Bebidas", items: [] };
const save = vi.fn(async () => ({ ok: true as const, data: null }));
const supabase = {};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.getAdmin.mockResolvedValue({ id: "u1", email: "" });
  fake.createClient.mockResolvedValue({ supabase });
  save.mockResolvedValue({ ok: true, data: null });
});

test("salva com a entrada conferida e o cliente de sessão", async () => {
  expect(await savePanel(schema, { ...input, extra: 1 }, save)).toEqual({
    ok: true,
    data: null,
  });
  expect(save).toHaveBeenCalledWith(input, supabase, {
    url: "https://exemplo.supabase.co",
  });
});

test("sem administrador, nem a entrada é olhada", async () => {
  fake.getAdmin.mockResolvedValue(null);

  expect(await savePanel(schema, null, save)).toEqual({
    ok: false,
    error: SESSION_EXPIRED,
  });
  expect(save).not.toHaveBeenCalled();
});

test("sem conseguir conferir quem é, não salva", async () => {
  fake.getAdmin.mockRejectedValue(new Error("banco fora"));

  expect(await savePanel(schema, input, save)).toEqual({
    ok: false,
    error: SAVE_FAILED,
  });
  expect(save).not.toHaveBeenCalled();
});

describe("entrada recusada", () => {
  test("diz o texto do schema e o campo", async () => {
    expect(await savePanel(schema, { ...input, name: "" }, save)).toEqual({
      ok: false,
      error: "Dê um nome.",
      field: "name",
    });
    expect(save).not.toHaveBeenCalled();
  });

  test("erro lá dentro aponta o primeiro campo, sem inglês", async () => {
    const wrong = { ...input, items: [{ price: "1" }] };

    expect(await savePanel(schema, wrong, save)).toEqual({
      ok: false,
      error: INVALID_INPUT,
      field: "items",
    });
  });

  test.each([null, undefined, "texto", 3, []])("%j é texto genérico", async (wrong) => {
    expect(await savePanel(schema, wrong, save)).toEqual({
      ok: false,
      error: INVALID_INPUT,
    });
  });

  test("lista de argumentos não tem campo", async () => {
    const args = z.tuple([z.string("Escolha a pasta.")]);

    expect(await savePanel(args, [1], save)).toEqual({
      ok: false,
      error: "Escolha a pasta.",
    });
  });
});

describe("falha ao salvar", () => {
  test("registra só o código", async () => {
    save.mockRejectedValue({ code: "23505", message: "Chave (name)=(Ana)" });

    expect(await savePanel(schema, input, save)).toEqual({
      ok: false,
      error: SAVE_FAILED,
    });
    expect(vi.mocked(console.error).mock.calls).toEqual([
      ["Não foi possível salvar.", { code: "23505" }],
    ]);
  });

  test("recusa de permissão é entrada vencida", async () => {
    save.mockRejectedValue({ code: "42501" });

    expect(await savePanel(schema, input, save)).toEqual({
      ok: false,
      error: SESSION_EXPIRED,
    });
  });

  test("o que não é erro também não escapa", async () => {
    save.mockRejectedValue(null);

    expect(await savePanel(schema, input, save)).toEqual({
      ok: false,
      error: SAVE_FAILED,
    });
  });
});
