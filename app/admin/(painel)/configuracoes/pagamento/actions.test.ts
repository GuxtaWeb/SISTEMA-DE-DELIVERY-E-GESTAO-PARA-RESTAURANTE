import { beforeEach, expect, test, vi } from "vitest";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import type { PaymentForm } from "@/types/settings";
import { savePaymentAction } from "./actions";

const fake = vi.hoisted(() => ({
  getAdmin: vi.fn(),
  savePayment: vi.fn(),
  updateTag: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag: fake.updateTag }));
vi.mock("@/services/auth", () => ({ getAdmin: fake.getAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: fake.createClient }));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({ url: "https://exemplo.supabase.co" }),
}));
vi.mock("@/services/settings", () => ({ savePayment: fake.savePayment }));

const form: PaymentForm = {
  pix: true,
  cash: true,
  card: false,
  pixKeyType: "email",
  pixKey: "fulano_da_silva.recebedor@example.com",
  pixName: "Fulano de Tal",
  pixCity: "Brasilia",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.getAdmin.mockResolvedValue({ id: "1", email: "" });
  fake.createClient.mockResolvedValue({ supabase: {} });
  fake.savePayment.mockResolvedValue(form);
});

test("grava, renova o cache e devolve o que ficou gravado", async () => {
  expect(await savePaymentAction(form)).toEqual({ ok: true, data: form });
  expect(fake.savePayment.mock.calls[0][1]).toMatchObject({ payments: ["pix", "cash"] });
  expect(fake.updateTag).toHaveBeenCalledExactlyOnceWith("configuracoes");
});

test("sem administrador não grava", async () => {
  fake.getAdmin.mockResolvedValue(null);

  expect(await savePaymentAction(form)).toEqual({ ok: false, error: SESSION_EXPIRED });
  expect(fake.savePayment).not.toHaveBeenCalled();
});

test("banco que recusa não renova o cache", async () => {
  fake.savePayment.mockResolvedValue("not_admin");
  expect(await savePaymentAction(form)).toEqual({ ok: false, error: SESSION_EXPIRED });

  fake.savePayment.mockResolvedValue("invalid");
  expect(await savePaymentAction(form)).toMatchObject({ ok: false });
  expect(fake.updateTag).not.toHaveBeenCalled();
});

test("chave recusada é apontada sem aparecer no erro nem no console", async () => {
  const result = await savePaymentAction({ ...form, pixKeyType: "cpf" });

  expect(result).toMatchObject({ ok: false, field: "pixKey" });
  expect(JSON.stringify(result)).not.toContain(form.pixKey);
  expect(console.error).not.toHaveBeenCalled();
  expect(fake.savePayment).not.toHaveBeenCalled();
});
