// Configurações pela API: quem não é administrador não grava, e findShiftProblems concorda com o
// que o banco aceita. Só no banco local, e no fim ele volta a ser como estava.
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { findShiftProblems } from "@/lib/calculations/week";
import type { Shift, Weekday } from "@/types/restaurant";
import {
  createAccount,
  deleteAccounts,
  removeRole,
  sql,
  visitorClient,
} from "./local-supabase";

/** O que já existia, para devolver no fim. */
const original = {
  hours: sql("select coalesce(jsonb_agg(t), '[]') from public.business_hours t;"),
  settings: sql("select to_jsonb(t) from public.restaurant_settings t;"),
};

afterAll(async () => {
  try {
    sql(`begin;
      delete from public.business_hours;
      insert into public.business_hours
        select * from jsonb_populate_recordset(null::public.business_hours, $json$${original.hours}$json$);
      update public.restaurant_settings set
        (name, description, phone, whatsapp, address, pickup_minutes, scheduling_enabled,
         scheduling_max_days, operation_mode) =
        (select name, description, phone, whatsapp, address, pickup_minutes, scheduling_enabled,
          scheduling_max_days, operation_mode
          from jsonb_populate_record(null::public.restaurant_settings, $json$${original.settings}$json$));
      commit;`);
  } finally {
    await deleteAccounts();
  }
});

const snapshot = () =>
  sql(`select jsonb_build_object(
    'settings', (select to_jsonb(t) from public.restaurant_settings t),
    'hours', (select jsonb_agg(to_jsonb(t) order by t.id) from public.business_hours t));`);

async function formerAdmin() {
  const client = await createAccount("admin");
  await removeRole(client);
  return client;
}

test.each([
  ["visitante", async () => visitorClient()],
  ["conta comum", () => createAccount()],
  ["ex-administrador", formerAdmin],
])("%s não grava configurações, botão nem horário", async (_, connect) => {
  const client = await connect();
  const before = snapshot();
  const update = (values: { name?: string; operation_mode?: "closed" }) =>
    client.from("restaurant_settings").update(values).eq("id", true).select("id");

  for (const values of [{ name: "Invadida" }, { operation_mode: "closed" as const }]) {
    const { data, error } = await update(values);
    // Recusado, ou a RLS não mostra linha nenhuma: o serviço trata os dois.
    if (error) expect(error.code).toBe("42501");
    else expect(data).toEqual([]);
  }
  for (const shifts of [[], [{ weekday: 1, opens_at: "10:00", closes_at: "11:00" }]]) {
    const { error } = await client.rpc("save_business_hours", { shifts });
    expect(error?.code).toBe("42501");
  }
  expect(snapshot()).toBe(before);
});

describe("findShiftProblems e o banco", () => {
  let admin: Awaited<ReturnType<typeof createAccount>>;
  beforeAll(async () => {
    admin = await createAccount("admin");
  });

  const shift = (weekday: number, opensAt: string, closesAt: string): Shift => ({
    weekday: weekday as Weekday,
    opensAt,
    closesAt,
  });

  const two = (value: number) => String(value).padStart(2, "0");

  /** Sorteio que se repete igual em toda execução. */
  function generated(seed: number): Shift[] {
    const bytes = createHash("sha512").update(`semana ${seed}`).digest();
    let next = 0;
    const draw = (size: number) => bytes[next++] % size;
    // Poucos dias e horas cheias ou meias: assim há muito encontro e muito quase.
    const time = () => `${two(draw(24))}:${draw(2) ? "30" : "00"}`;
    const days = [6, 0, 1];
    return Array.from({ length: 2 + draw(3) }, () => shift(days[draw(3)], time(), time()));
  }

  const chosen: Shift[][] = [
    [],
    [shift(6, "18:00", "02:00"), shift(0, "02:00", "05:00")],
    [shift(6, "18:00", "02:00"), shift(0, "01:59", "05:00")],
    [shift(1, "08:00", "08:00"), shift(2, "08:00", "08:00")],
    [shift(1, "08:00", "08:00"), shift(2, "07:59", "08:00")],
    [shift(1, "11:00", "15:00"), shift(1, "15:00", "18:00")],
    [shift(1, "18:00", "20:00"), shift(1, "18:00", "20:00")],
    [0, 1, 2, 3, 4, 5, 6].map((day) => shift(day, "00:00", "00:00")),
  ];
  const weeks = [...chosen, ...Array.from({ length: 48 }, (_, i) => generated(i))];

  test("concordam em todas as semanas", async () => {
    let accepted = 0;
    for (const week of weeks) {
      const { error } = await admin.rpc("save_business_hours", {
        shifts: week.map(({ weekday, opensAt, closesAt }) => ({
          weekday,
          opens_at: opensAt,
          closes_at: closesAt,
        })),
      });
      // 23505 é o mesmo dia e hora duas vezes, que também se sobrepõe.
      if (error) expect(["23P01", "23505"]).toContain(error.code);
      else accepted++;
      expect(findShiftProblems(week).length === 0, JSON.stringify(week)).toBe(!error);
    }
    // Prova dos dois lados, não de um só.
    expect(accepted).toBeGreaterThan(10);
    expect(weeks.length - accepted).toBeGreaterThan(10);
  });
});
