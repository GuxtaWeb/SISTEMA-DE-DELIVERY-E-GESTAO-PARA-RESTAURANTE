import { createHash, randomBytes } from "node:crypto";
import { afterAll, expect, test } from "vitest";
import { serviceClient } from "./local-supabase";

const service = serviceClient();
const newKey = () => createHash("sha256").update(randomBytes(32)).digest("hex");
const keys = [newKey(), newKey()];

/** Janela de um dia: a rajada não cruza a virada (salvo à meia-noite UTC). */
const burst = (rateKey: string) =>
  Promise.all(
    Array.from({ length: 50 }, () =>
      service.rpc("hit_rate_limit", {
        rate_key: rateKey,
        max_hits: 10,
        window_seconds: 86_400,
      }),
    ),
  );

afterAll(async () => {
  const { error } = await service.from("rate_limits").delete().in("key", keys);
  if (error) throw error;
});

test("de 50 tentativas ao mesmo tempo, com limite 10, passam exatamente 10", async () => {
  const [warmUp, key] = keys;
  // Abre antes as conexões: sem isto, as chamadas chegariam ao banco em fila.
  await burst(warmUp);

  const answers = await burst(key);

  expect(answers.filter(({ error }) => error)).toEqual([]);
  expect(answers.filter(({ data }) => data === true)).toHaveLength(10);
  expect(answers.filter(({ data }) => data === false)).toHaveLength(40);
});
