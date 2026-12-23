// O que o teste do banco não vê: o código malformado e o que vai na mensagem de erro.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getPublicOrder } from "./order-status";

const fake = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/secret", () => ({
  createSecretClient: () => ({ rpc: fake.rpc }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const token = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  fake.rpc.mockReset();
  fake.rpc.mockResolvedValue({ data: null, error: null });
});

describe("pedido pelo código do link", () => {
  test.each(["", "abc", `${token}0`, ` ${token}`])(
    "o que não é UUID (%j) não vai ao banco",
    async (wrong) => {
      expect(await getPublicOrder(wrong)).toBeNull();
      expect(fake.rpc).not.toHaveBeenCalled();
    },
  );

  test("que não existe é nulo", async () => {
    expect(await getPublicOrder(token)).toBeNull();
    expect(fake.rpc).toHaveBeenCalledWith("get_public_order", { token });
  });

  test("falha é erro, sem o código do pedido", async () => {
    fake.rpc.mockResolvedValue({
      data: null,
      error: { code: "57014", message: `demorou para ${token}` },
    });

    await expect(getPublicOrder(token)).rejects.toThrow(
      /^Não deu para ler o pedido \(57014\)\.$/,
    );
  });
});
