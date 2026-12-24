import { describe, expect, test } from "vitest";
import type { SettingsForm } from "@/types/settings";
import { modeSchema, settingsSchema, weekSchema } from "./settings";

const form = (changes: Partial<SettingsForm> = {}): SettingsForm => ({
  name: "Cantina da Praça",
  description: "Comida caseira",
  phone: "(11) 3333-4444",
  whatsapp: "(11) 98765-4321",
  address: "Rua A, 1",
  pickupMinutes: "30",
  acceptsSchedule: true,
  scheduleDays: "2",
  logo: null,
  ...changes,
});

const parse = (changes: Partial<SettingsForm> = {}) =>
  settingsSchema.parse(form(changes));

/** Campo e mensagem do que foi recusado. */
const refusal = (changes: Partial<SettingsForm>) =>
  settingsSchema
    .safeParse(form(changes))
    .error?.issues.map(({ path, message }) => [path.join("."), message]);

describe("settingsSchema", () => {
  test("sai pronto para gravar", () => {
    expect(parse()).toEqual({
      name: "Cantina da Praça",
      description: "Comida caseira",
      phone: "1133334444",
      whatsapp: "11987654321",
      address: "Rua A, 1",
      pickup_minutes: 30,
      scheduling_enabled: true,
      scheduling_max_days: 2,
      logo: null,
    });
  });

  test("o logotipo vai sem o endereço da prévia, e caminho torto não passa", () => {
    const logo = { path: "marca/a.png", width: 320, height: 80, src: "x" };

    expect(parse({ logo }).logo).toEqual({ path: "marca/a.png", width: 320, height: 80 });
    expect(refusal({ logo: { ...logo, path: "marca/../a.png" } })?.[0][0]).toBe("logo.path");
  });

  test("vazio vira nulo", () => {
    expect(
      parse({ name: " ", description: "", phone: "", whatsapp: " ", address: "\n", pickupMinutes: "" }),
    ).toMatchObject({
      name: null,
      description: null,
      phone: null,
      whatsapp: null,
      address: null,
      pickup_minutes: null,
    });
  });

  test("o nome perde espaços repetidos e quebras de linha", () => {
    expect(parse({ name: "  Bar\n do\t\u00a0 Zé  " }).name).toBe("Bar do Zé");
  });

  test.each(["🍔🍕", "\u200b\u200b", "\u3164", "---", "️"])(
    "nome sem letra nem número (%j) não vale",
    (name) => {
      expect(refusal({ name })).toEqual([["name", "O nome precisa ter letras ou números."]]);
    },
  );

  test("limites de tamanho", () => {
    expect(refusal({ name: "a".repeat(61) })).toEqual([["name", "Use até 60 letras."]]);
    expect(refusal({ description: "a".repeat(161) })).toEqual([["description", "Use até 160 letras."]]);
    expect(refusal({ address: "a".repeat(201) })).toEqual([["address", "Use até 200 letras."]]);
  });

  test.each([
    ["+55 (11) 98765-4321", "11987654321"],
    ["5511987654321", "11987654321"],
    ["+551133334444", "1133334444"],
    ["55 99876-5432", "55998765432"],
    ["0800 123 4567", "08001234567"],
  ])("telefone %s", (phone, digits) => {
    expect(parse({ phone }).phone).toBe(digits);
  });

  test.each(["98765-4321", "+1 11 98765-4321", "11 98765-4321 ramal 2", "(01) 3333-4444", "---"])(
    "telefone %s é recusado",
    (phone) => {
      expect(refusal({ phone })).toEqual([["phone", "Confira o telefone, com DDD."]]);
    },
  );

  test("0800 não é WhatsApp", () => {
    expect(refusal({ whatsapp: "0800 123 4567" })).toEqual([["whatsapp", "Confira o WhatsApp, com DDD."]]);
  });

  test.each(["0", "241", "1,5", "-3", "1e2", "meia hora"])("preparo %s é recusado", (pickupMinutes) => {
    expect(refusal({ pickupMinutes })?.[0][0]).toBe("pickupMinutes");
  });

  test.each(["", "0", "15", "x"])("ligado, %j dias é recusado", (scheduleDays) => {
    expect(refusal({ scheduleDays })).toEqual([["scheduleDays", "Diga até quantos dias, de 1 a 14."]]);
  });

  test.each(["", "30", "x"])("desligado, %j não trava nem apaga o guardado", (scheduleDays) => {
    const saved = parse({ acceptsSchedule: false, scheduleDays });

    expect(saved.scheduling_enabled).toBe(false);
    expect(saved).not.toHaveProperty("scheduling_max_days");
  });

  test("texto que não é texto é recusado", () => {
    expect(settingsSchema.safeParse({ ...form(), name: 123 }).success).toBe(false);
  });
});

describe("weekSchema", () => {
  const good = { weekday: 1, opensAt: "18:00", closesAt: "02:00" };

  test("aceita a semana certa", () => {
    expect(weekSchema.parse([good])).toEqual([good]);
  });

  test.each([
    [{ ...good, weekday: 7 }],
    [{ ...good, weekday: "1" }],
    [{ ...good, opensAt: "18:00:00" }],
    [{ ...good, closesAt: "24:00" }],
    [{ ...good, id: "x" }],
  ])("recusa %j", (shift) => {
    expect(weekSchema.safeParse([shift]).success).toBe(false);
  });

  test("turno por cima de outro é apontado no campo", () => {
    const result = weekSchema.safeParse([good, { ...good, opensAt: "19:00" }]);

    expect(result.error?.issues[0].path).toEqual([1, "opensAt"]);
  });

  test("turnos demais", () => {
    expect(weekSchema.safeParse(Array(71).fill(good)).success).toBe(false);
  });
});

test("modeSchema só aceita os três do banco", () => {
  expect(modeSchema.options).toEqual(["schedule", "open", "closed"]);
  expect(modeSchema.safeParse("aberto").success).toBe(false);
});
