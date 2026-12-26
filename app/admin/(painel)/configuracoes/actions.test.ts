import { beforeEach, expect, test, vi } from "vitest";
import { SAVE_FAILED, SESSION_EXPIRED } from "@/lib/panel/save";
import type { SetupStep } from "@/lib/panel/setup";
import { INVALID_INPUT } from "@/services/panel-save";
import { saveSettingsAction, saveWeekAction, setModeAction } from "./actions";

const fake = vi.hoisted(() => ({
  getAdmin: vi.fn(),
  requireAdmin: vi.fn(),
  saveSettings: vi.fn(),
  saveWeek: vi.fn(),
  saveMode: vi.fn(),
  readStoreSetup: vi.fn(),
  updateTag: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag: fake.updateTag }));
vi.mock("@/services/auth", () => ({
  getAdmin: fake.getAdmin,
  requireAdmin: fake.requireAdmin,
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: fake.createClient }));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseEnv: () => ({ url: "https://exemplo.supabase.co" }),
}));
vi.mock("@/services/settings", () => ({
  saveSettings: fake.saveSettings,
  saveWeek: fake.saveWeek,
  saveMode: fake.saveMode,
}));

vi.mock("@/services/store-setup", () => ({
  readStoreSetup: fake.readStoreSetup,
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
  logo: null,
};
const shift = { weekday: 1 as const, opensAt: "18:00", closesAt: "23:00" };
const supabase = {};

const hours = (isMissing: boolean): SetupStep => ({
  id: "hours",
  title: "Horários",
  missing: isMissing
    ? { what: "os horários", text: "", href: "", label: "" }
    : null,
});

const saves = [
  ["cadastro", () => saveSettingsAction(form), fake.saveSettings],
  ["horários", () => saveWeekAction([shift]), fake.saveWeek],
  ["botão", () => setModeAction("closed"), fake.saveMode],
] as const;

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.getAdmin.mockResolvedValue({ id: "1", email: "" });
  fake.createClient.mockResolvedValue({ supabase });
  fake.saveSettings.mockResolvedValue(form);
  fake.saveWeek.mockResolvedValue("ok");
  fake.saveMode.mockResolvedValue("ok");
  fake.readStoreSetup.mockResolvedValue([hours(false)]);
});

test.each(saves)("%s: sem administrador, avisa sem desviar", async (_, act, save) => {
  fake.getAdmin.mockResolvedValue(null);

  expect(await act()).toEqual({ ok: false, error: SESSION_EXPIRED });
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
  expect(await act()).toEqual({ ok: false, error: SESSION_EXPIRED });
  expect(fake.updateTag).not.toHaveBeenCalled();

  save.mockResolvedValue(save === fake.saveSettings ? form : "ok");
  expect(await act()).toMatchObject({ ok: true });
  expect(fake.updateTag).toHaveBeenCalledExactlyOnceWith("configuracoes");
});

test("o cadastro vai convertido, e volta como ficou gravado", async () => {
  expect(await saveSettingsAction(form)).toEqual({ ok: true, data: form });
  expect(fake.saveSettings.mock.calls[0][2]).toMatchObject({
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

test("logotipo recusado é apontado, sem renovar o cache", async () => {
  fake.saveSettings.mockResolvedValue({ photoError: "A foto não chegou." });

  expect(await saveSettingsAction(form)).toEqual({
    ok: false,
    error: "A foto não chegou.",
    field: "logo",
  });
  expect(fake.updateTag).not.toHaveBeenCalled();
});

test("turno sobreposto que o banco recusa tem texto próprio", async () => {
  fake.saveWeek.mockResolvedValue("overlap");

  expect(await saveWeekAction([shift])).toMatchObject({
    ok: false,
    error: expect.stringContaining("por cima do outro"),
  });
});

test("entrada que não é o formulário não mostra texto do Zod", async () => {
  for (const result of [
    await saveSettingsAction(null as never),
    await saveWeekAction("x" as never),
    await setModeAction("aberto" as never),
  ]) {
    expect(result).toMatchObject({
      ok: false,
      error: INVALID_INPUT,
    });
  }
});

const opening = ["open", "schedule"] as const;

test.each(opening)("%s: com cadastro faltando, recusa e não grava", async (mode) => {
  fake.readStoreSetup.mockResolvedValue([hours(true)]);

  expect(await setModeAction(mode)).toEqual({
    ok: false,
    error: "A loja ainda não pode abrir. Falta cadastrar: os horários.",
    field: "setup",
  });
  // Lê com a sessão de quem entrou.
  expect(fake.readStoreSetup).toHaveBeenCalledExactlyOnceWith(supabase);
  expect(fake.saveMode).not.toHaveBeenCalled();
  expect(fake.updateTag).not.toHaveBeenCalled();
});

test.each(opening)("%s: com tudo pronto, grava", async (mode) => {
  expect(await setModeAction(mode)).toEqual({ ok: true, data: mode });
  expect(fake.saveMode).toHaveBeenCalledExactlyOnceWith(supabase, mode);
  expect(fake.updateTag).toHaveBeenCalledOnce();
});

test.each(opening)("%s: sem conseguir ler, não abre na dúvida", async (mode) => {
  fake.readStoreSetup.mockRejectedValue(new Error("fora"));

  // Sem a marca: aqui tentar de novo adianta.
  expect(await setModeAction(mode)).toEqual({ ok: false, error: SAVE_FAILED });
  expect(fake.saveMode).not.toHaveBeenCalled();
  expect(fake.updateTag).not.toHaveBeenCalled();
});

test("fechar pode sempre, sem nem ler o cadastro", async () => {
  fake.readStoreSetup.mockRejectedValue(new Error("fora"));

  expect(await setModeAction("closed")).toEqual({ ok: true, data: "closed" });
  expect(fake.readStoreSetup).not.toHaveBeenCalled();
});

test("sem administrador, o cadastro nem é lido", async () => {
  fake.getAdmin.mockResolvedValue(null);

  expect(await setModeAction("open")).toEqual({
    ok: false,
    error: SESSION_EXPIRED,
  });
  expect(fake.readStoreSetup).not.toHaveBeenCalled();
});
