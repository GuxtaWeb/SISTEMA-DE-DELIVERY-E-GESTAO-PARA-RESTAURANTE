import { beforeEach, expect, test, vi } from "vitest";
import { saveSettingsAction, saveWeekAction, setModeAction } from "./actions";

const fake = vi.hoisted(() => ({
  getAdmin: vi.fn(),
  requireAdmin: vi.fn(),
  saveSettings: vi.fn(),
  saveWeek: vi.fn(),
  saveMode: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag: fake.updateTag }));
vi.mock("@/services/auth", () => ({
  getAdmin: fake.getAdmin,
  requireAdmin: fake.requireAdmin,
}));
vi.mock("@/services/settings", () => ({
  saveSettings: fake.saveSettings,
  saveWeek: fake.saveWeek,
  saveMode: fake.saveMode,
}));

const form = {
  name: "Cantina",
  description: "",
  phone: "(11) 3333-4444",
  whatsapp: "",
  address: "",
  pickupMinutes: "",
  acceptsSchedule: false,
  scheduleDays: "2",
};
const shift = { weekday: 1 as const, opensAt: "18:00", closesAt: "23:00" };
const EXPIRED = "Sua entrada venceu. Entre de novo para salvar.";

const saves = [
  ["cadastro", () => saveSettingsAction(form), fake.saveSettings],
  ["horários", () => saveWeekAction([shift]), fake.saveWeek],
  ["botão", () => setModeAction("closed"), fake.saveMode],
] as const;

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.getAdmin.mockResolvedValue({ id: "1", email: "" });
  fake.saveSettings.mockResolvedValue(form);
  fake.saveWeek.mockResolvedValue("ok");
  fake.saveMode.mockResolvedValue("ok");
});

test.each(saves)("%s: sem administrador, avisa sem desviar", async (_, act, save) => {
  fake.getAdmin.mockResolvedValue(null);

  expect(await act()).toEqual({ ok: false, error: EXPIRED });
  expect(save).not.toHaveBeenCalled();
  expect(fake.requireAdmin).not.toHaveBeenCalled();
  expect(fake.updateTag).not.toHaveBeenCalled();
});

test.each(saves)("%s: banco fora não estoura", async (_, act, save) => {
  const offline = { ok: false, error: expect.stringContaining("internet") };
  fake.getAdmin.mockRejectedValue(new Error("fora"));
  expect(await act()).toMatchObject(offline);
  expect(save).not.toHaveBeenCalled();

  fake.getAdmin.mockResolvedValue({ id: "1", email: "" });
  save.mockRejectedValue(new Error("fora"));
  expect(await act()).toMatchObject(offline);
  expect(fake.updateTag).not.toHaveBeenCalled();
});

test.each(saves)("%s: só renova o cache se gravou", async (_, act, save) => {
  save.mockResolvedValue("not_admin");
  expect(await act()).toEqual({ ok: false, error: EXPIRED });
  expect(fake.updateTag).not.toHaveBeenCalled();

  save.mockResolvedValue(save === fake.saveSettings ? form : "ok");
  expect(await act()).toMatchObject({ ok: true });
  expect(fake.updateTag).toHaveBeenCalledExactlyOnceWith("configuracoes");
});

test("o cadastro vai convertido, e volta como ficou gravado", async () => {
  expect(await saveSettingsAction(form)).toEqual({ ok: true, data: form });
  expect(fake.saveSettings.mock.calls[0][0]).toMatchObject({
    phone: "1133334444",
    description: null,
  });
});

test("campo recusado é apontado, e nada é gravado", async () => {
  expect(await saveSettingsAction({ ...form, phone: "123" })).toEqual({
    ok: false,
    error: "Confira o telefone, com DDD.",
    field: "phone",
  });
  expect(fake.saveSettings).not.toHaveBeenCalled();
});

test("entrada que não é o formulário não mostra texto do Zod", async () => {
  for (const result of [
    await saveSettingsAction(null as never),
    await saveWeekAction("x" as never),
    await setModeAction("aberto" as never),
  ]) {
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining("Recarregue"),
    });
  }
});
