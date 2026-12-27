// O que o banco local não provoca: a resposta perdida. O resto está em tests/db/privacidade.test.ts.
import { beforeEach, expect, test, vi } from "vitest";
import { ERASE_NO_ANSWER } from "@/lib/panel/customer-text";
import { SAVE_FAILED, SESSION_EXPIRED } from "@/lib/panel/save";
import { INVALID_INPUT } from "@/services/panel-save";
import { eraseCustomer } from "./actions";

const fake = vi.hoisted(() => ({
  refresh: vi.fn(),
  getAdmin: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("next/cache", () => ({ refresh: fake.refresh }));
vi.mock("@/services/auth", () => ({ getAdmin: fake.getAdmin }));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: { rpc: fake.rpc } }),
}));

const id = "0608ed06-e3ef-48c4-8e65-062905329f5c";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.getAdmin.mockResolvedValue({ id: "u1", email: "" });
  fake.rpc.mockResolvedValue({ data: { result: "ok" }, error: null });
});

test("apagou: chama só a função do banco e atualiza a tela", async () => {
  expect(await eraseCustomer(id)).toEqual({ ok: true, data: null });
  expect(fake.rpc).toHaveBeenCalledExactlyOnceWith("erase_customer", {
    customer_id: id,
  });
  expect(fake.refresh).toHaveBeenCalledOnce();
});

test.each([
  [{ result: "not_found" }, "não está mais no cadastro"],
  [{ result: "open_orders", numbers: [12, 15] }, "Os pedidos 12 e 15 estão"],
])("%o vira aviso, e a tela fica", async (data, text) => {
  fake.rpc.mockResolvedValue({ data, error: null });
  expect(await eraseCustomer(id)).toEqual({
    ok: false,
    error: expect.stringContaining(text),
  });
  expect(fake.refresh).not.toHaveBeenCalled();
});

test.each([
  ["resposta perdida", "", ERASE_NO_ANSWER],
  ["sem permissão", "42501", SESSION_EXPIRED],
  ["outra recusa", "23514", SAVE_FAILED],
])("%s", async (_, code, error) => {
  fake.rpc.mockResolvedValue({ data: null, error: { code } });
  expect(await eraseCustomer(id)).toEqual({ ok: false, error });
  expect(fake.refresh).not.toHaveBeenCalled();
});

test("resposta que ninguém prevê não passa por apagado", async () => {
  fake.rpc.mockResolvedValue({ data: null, error: null });
  expect(await eraseCustomer(id)).toEqual({ ok: false, error: SAVE_FAILED });
});

test("sem administrador, ou com id que não é uuid, nada chega ao banco", async () => {
  expect(await eraseCustomer("1")).toEqual({ ok: false, error: INVALID_INPUT });
  fake.getAdmin.mockResolvedValue(null);
  expect(await eraseCustomer(id)).toEqual({ ok: false, error: SESSION_EXPIRED });
  expect(fake.rpc).not.toHaveBeenCalled();
});
