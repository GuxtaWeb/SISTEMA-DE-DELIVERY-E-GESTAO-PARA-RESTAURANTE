import { beforeEach, describe, expect, test, vi } from "vitest";
import { getRealtimeToken } from "./realtime-token";

const fake = vi.hoisted(() => ({ requireAdmin: vi.fn(), getSession: vi.fn() }));

vi.mock("./auth", () => ({ requireAdmin: fake.requireAdmin }));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    supabase: { auth: { getSession: fake.getSession } },
  }),
}));

const session = {
  access_token: "acesso",
  refresh_token: "renovacao",
  expires_at: 1900000000,
  user: { id: "u1", email: "nome@exemplo.com" },
};

beforeEach(() => {
  vi.resetAllMocks();
  fake.requireAdmin.mockResolvedValue({ id: "u1" });
  fake.getSession.mockResolvedValue({ data: { session }, error: null });
});

describe("token do tempo real", () => {
  test("só leva o de acesso e o vencimento", async () => {
    expect(await getRealtimeToken()).toStrictEqual({
      token: "acesso",
      expiresAt: 1900000000,
    });
  });

  test("quem não é administrador não chega à sessão", async () => {
    fake.requireAdmin.mockRejectedValue(new Error("redirect /admin/login"));

    await expect(getRealtimeToken()).rejects.toThrow("redirect");
    expect(fake.getSession).not.toHaveBeenCalled();
  });

  test("sem conseguir conferir é erro comum: o `listen` tenta de novo", async () => {
    fake.requireAdmin.mockRejectedValue(new Error("Não foi possível conferir."));

    await expect(getRealtimeToken()).rejects.toThrow(/^Não foi possível/);
    expect(fake.getSession).not.toHaveBeenCalled();
  });

  test("sem sessão é erro sem detalhes", async () => {
    fake.getSession.mockResolvedValue({
      data: { session: null },
      error: { message: "nome@exemplo.com" },
    });

    await expect(getRealtimeToken()).rejects.toThrow(/^Sem sessão\.$/);
  });
});
