import { beforeEach, expect, test, vi } from "vitest";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import type { DeliveryForm } from "@/types/settings";
import { saveDeliveryAction } from "./actions";

const fake = vi.hoisted(() => ({
  getAdmin: vi.fn(),
  saveDelivery: vi.fn(),
  hasActiveZone: vi.fn(),
  updateTag: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag: fake.updateTag }));
vi.mock("@/services/auth", () => ({ getAdmin: fake.getAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: fake.createClient }));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({ url: "https://exemplo.supabase.co" }),
}));
vi.mock("@/services/settings", () => ({ saveDelivery: fake.saveDelivery }));
vi.mock("@/services/panel-delivery", () => ({ hasActiveZone: fake.hasActiveZone }));

const form: DeliveryForm = {
  acceptsPickup: true,
  cityCepRanges: [{ from: "13480-000", to: "" }],
  defaultFeeCents: 500,
  defaultMinOrderCents: 0,
};
const noPickup = { ...form, acceptsPickup: false };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.getAdmin.mockResolvedValue({ id: "1", email: "" });
  fake.createClient.mockResolvedValue({ supabase: {} });
  fake.saveDelivery.mockResolvedValue(form);
  fake.hasActiveZone.mockResolvedValue(false);
});

test("com retirada, grava sem olhar as regiões", async () => {
  expect(await saveDeliveryAction(form)).toEqual({ ok: true, data: form });
  expect(fake.hasActiveZone).not.toHaveBeenCalled();
  expect(fake.updateTag).toHaveBeenCalledExactlyOnceWith("configuracoes");
});

test("sem retirada e sem região ativa, recusa e não grava", async () => {
  expect(await saveDeliveryAction(noPickup)).toEqual({
    ok: false,
    error:
      "Sem retirada, a loja precisa entregar. Ative uma região de entrega antes de desligar a retirada.",
    field: "acceptsPickup",
  });
  expect(fake.saveDelivery).not.toHaveBeenCalled();
  expect(fake.updateTag).not.toHaveBeenCalled();

  fake.hasActiveZone.mockResolvedValue(true);
  expect(await saveDeliveryAction(noPickup)).toMatchObject({ ok: true });
});

test("sem administrador não grava; banco que recusa não renova o cache", async () => {
  fake.saveDelivery.mockResolvedValue("not_admin");
  expect(await saveDeliveryAction(form)).toEqual({ ok: false, error: SESSION_EXPIRED });
  expect(fake.updateTag).not.toHaveBeenCalled();

  fake.getAdmin.mockResolvedValue(null);
  fake.saveDelivery.mockClear();
  expect(await saveDeliveryAction(form)).toEqual({ ok: false, error: SESSION_EXPIRED });
  expect(fake.saveDelivery).not.toHaveBeenCalled();
});
