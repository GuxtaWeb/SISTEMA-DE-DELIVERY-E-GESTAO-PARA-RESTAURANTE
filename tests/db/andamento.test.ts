// Andamento pela API e pelo tempo real: quem muda, quem escuta, quem envia e o que o `listen`
// faz quando a conexão cai.
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { connect, createServer, type Socket } from "node:net";
import { RealtimeClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { listen } from "@/lib/supabase/browser";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  serviceClient,
  sql,
  userId,
  visitorClient,
} from "./local-supabase";

type Client = ReturnType<typeof visitorClient>;
type Message = { event: string; payload: Record<string, unknown> };

const WAIT = { timeout: 20_000, interval: 25 };
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const orders: string[] = [];
const cleanups: (() => unknown)[] = [];

function createOrder() {
  const id = randomUUID();
  const token = randomUUID();
  orders.push(id);
  sql(`insert into public.orders (id, public_token, idempotency_key, customer_name, customer_phone,
      fulfillment, subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method)
    values ('${id}', '${token}', gen_random_uuid(), 'Pessoa de prova', '11912345678',
      'pickup', 100, 0, 0, 100, 'cash');`);
  return { id, token };
}

const row = (id: string) =>
  sql(`select to_jsonb(o) from public.orders as o where id = '${id}';`);

/** Sinal direto no banco, sem mudar o status de ninguém. */
const togglePayment = (id: string, times = 1) =>
  sql(
    `update public.orders set payment_status =
       case payment_status when 'paid' then 'pending' else 'paid' end::public.payment_status
     where id = '${id}';\n`.repeat(times),
  );

async function accessToken(client: Client) {
  const { data } = await client.auth.getSession();
  return data.session!;
}

/** Canal cru, sem os cuidados do `listen`: é o que um intruso usaria. */
async function join(
  topic: string,
  { token, isPrivate = false }: { token?: string; isPrivate?: boolean } = {},
) {
  const client = new RealtimeClient(
    `${local.url.replace(/^http/, "ws")}/realtime/v1`,
    {
      params: { apikey: local.publishableKey },
      ...(token && { accessToken: async () => token }),
    },
  );
  cleanups.push(() => client.disconnect());
  if (token) await client.setAuth();

  const messages: Message[] = [];
  const channel = client.channel(topic, { config: { private: isPrivate } });
  channel.on("broadcast", { event: "*" }, (message) => {
    messages.push(message as unknown as Message);
  });
  const status = await new Promise<string>((done) =>
    channel.subscribe(done),
  );
  return { status, messages, channel };
}

/** O `listen` de verdade, anotando o que avisa. */
function watch(options: Partial<Parameters<typeof listen>[0]> & { topic: string }) {
  const seen = { changes: 0, connections: [] as boolean[], stop: () => {} };
  seen.stop = listen({
    ...options,
    onChange: () => (seen.changes += 1),
    onConnection: (value) => seen.connections.push(value),
  });
  cleanups.push(seen.stop);
  return seen;
}

let admin: Client;
let otherAdmin: Client;
let common: Client;
let former: Client;

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  [admin, otherAdmin, common, former] = await Promise.all([
    createAccount("admin"),
    createAccount("admin"),
    createAccount(),
    createAccount("admin"),
  ]);
  await removeRole(former);
});

afterAll(async () => {
  try {
    for (const cleanup of cleanups) await cleanup();
    if (orders.length) {
      sql(`delete from public.orders where id in (${orders.map((id) => `'${id}'`)});`);
    }
  } finally {
    vi.unstubAllEnvs();
    await deleteAccounts();
  }
  // Com o computador ocupado, fechar as conexões passa dos 10 segundos padrão.
}, 60_000);

// Sozinho, para contar os sinais do painel.
test("o administrador recebe pedido criado, status e pagamento, só com um id", async () => {
  const { access_token: token } = await accessToken(admin);
  const panel = await join("painel", { token, isPrivate: true });
  expect(panel.status).toBe("SUBSCRIBED");
  const received = (count: number) =>
    vi.waitFor(() => expect(panel.messages).toHaveLength(count), WAIT);

  const { id } = createOrder();
  await received(1);
  const status = await admin.rpc("set_order_status", {
    order_id: id,
    from_status: "pending",
    to_status: "confirmed",
  });
  expect(status.data).toEqual({ result: "ok", status: "confirmed" });
  await received(2);
  const payment = await admin.rpc("set_payment_status", {
    order_id: id,
    to_status: "paid",
  });
  expect(payment.data).toEqual({ result: "ok", status: "paid" });
  await received(3);

  for (const { event, payload } of panel.messages) {
    expect(event).toBe("changed");
    expect(Object.keys(payload)).toEqual(["id"]);
  }
});

describe.concurrent("em paralelo", { timeout: 60_000 }, () => {
  test("duas mudanças ao mesmo tempo: uma entra e a outra é recusada", async () => {
    for (let round = 0; round < 8; round += 1) {
      const { id } = createOrder();
      const targets = ["confirmed", "cancelled"] as const;
      const answers = await Promise.all(
        [admin, otherAdmin].map(async (client, index) => {
          const { data, error } = await client.rpc("set_order_status", {
            order_id: id,
            from_status: "pending",
            to_status: targets[index],
          });
          expect(error).toBeNull();
          return data as { result: string; status: string };
        }),
      );

      expect(answers.map((answer) => answer.result).sort()).toEqual(["ok", "stale"]);
      const winner = answers.find((answer) => answer.result === "ok")!;
      expect(answers.every((answer) => answer.status === winner.status)).toBe(true);
      expect(JSON.parse(row(id)).status).toBe(winner.status);
    }
  });

  test("só o administrador muda, e só a chave secreta lê o pedido do cliente", async () => {
    const { id, token } = createOrder();
    const before = row(id);
    const changes = (client: Client) => [
      client.rpc("set_order_status", {
        order_id: id,
        from_status: "pending",
        to_status: "confirmed",
      }),
      client.rpc("set_payment_status", { order_id: id, to_status: "paid" }),
    ];
    const read = (client: Client) => client.rpc("get_public_order", { token });

    const service = serviceClient();
    const refused = [
      ...[visitorClient(), common, former].flatMap((client) => [
        ...changes(client),
        read(client),
      ]),
      read(admin),
      ...changes(service),
    ];
    for (const [index, attempt] of refused.entries()) {
      const { data, error } = await attempt;
      expect(error?.code, `tentativa ${index}`).toBe("42501");
      expect(data).toBeNull();
    }
    expect(row(id)).toBe(before);
    expect((await read(service)).data).toMatchObject({ status: "pending" });
  });

  test("só o administrador escuta o painel", async () => {
    const tokens = await Promise.all(
      [admin, common, former].map(async (client) => (await accessToken(client)).access_token),
    );
    const [control, ...refused] = await Promise.all([
      join("painel", { token: tokens[0], isPrivate: true }),
      join("painel", { isPrivate: true }),
      join("painel", { token: tokens[1], isPrivate: true }),
      join("painel", { token: tokens[2], isPrivate: true }),
    ]);
    // Entrar como canal público pode, mas os sinais do painel não passam por ele.
    const open = await Promise.all([
      join("painel"),
      join("painel", { token: tokens[1] }),
      join("painel", { token: tokens[2] }),
    ]);
    expect(control.status).toBe("SUBSCRIBED");
    expect(refused.map((each) => each.status)).toEqual(Array(3).fill("CHANNEL_ERROR"));

    createOrder();

    await vi.waitFor(() => expect(control.messages.length).toBeGreaterThan(0), WAIT);
    await pause(300);
    for (const each of [...refused, ...open]) {
      expect(each.messages.filter((m) => m.event === "changed")).toEqual([]);
    }
  });

  test("ninguém envia ao painel", async () => {
    const event = `invasao-${randomUUID()}`;
    const sessions = await Promise.all(
      [admin, common, former].map(async (client) => (await accessToken(client)).access_token),
    );
    const control = await join("painel", { token: sessions[0], isPrivate: true });
    // Prova de que os envios saem: o canal público de mesmo nome recebe os dele.
    const open = await join("painel");

    for (const token of [undefined, ...sessions]) {
      for (const isPrivate of [true, false]) {
        const sender = await join("painel", { token, isPrivate });
        // Quem não entrou no canal não tem por onde enviar; sobra o REST, abaixo.
        if (sender.status === "SUBSCRIBED") {
          await sender.channel.send({ type: "broadcast", event, payload: {} });
        }
        const answer = await fetch(`${local.url}/realtime/v1/api/broadcast`, {
          method: "POST",
          headers: {
            apikey: local.publishableKey,
            "content-type": "application/json",
            ...(token && { authorization: `Bearer ${token}` }),
          },
          body: JSON.stringify({
            messages: [{ topic: "painel", event, payload: {}, private: isPrivate }],
          }),
        });
        await answer.body?.cancel();
      }
    }
    createOrder();

    const invasions = (of: { messages: Message[] }) =>
      of.messages.filter((message) => message.event === event);
    await vi.waitFor(() => {
      expect(control.messages.some((m) => m.event === "changed")).toBe(true);
      expect(invasions(open).length).toBeGreaterThan(0);
    }, WAIT);
    await pause(500);
    expect(invasions(control)).toEqual([]);
  });

  test("o visitante com o código recebe o sinal do próprio pedido, e só dele", async () => {
    const [mine, other] = [createOrder(), createOrder()];
    const [first, second] = await Promise.all(
      [mine, other].map((order) => join(`pedido:${order.token}`)),
    );

    togglePayment(mine.id);
    await vi.waitFor(() => expect(first.messages).toHaveLength(1), WAIT);
    togglePayment(other.id);
    await vi.waitFor(() => expect(second.messages).toHaveLength(1), WAIT);

    expect(first.messages).toHaveLength(1);
    expect(Object.keys(first.messages[0].payload)).toEqual(["id"]);
  });

  test("uma rajada de sinais vira poucas buscas, sem perder a última", async () => {
    const { token } = createOrder();
    const seen = watch({ topic: `pedido:${token}` });
    const intruder = await join(`pedido:${token}`);
    await vi.waitFor(() => expect(seen.connections).toEqual([true]), WAIT);
    await pause(2_200);
    const before = seen.changes;

    for (let count = 0; count < 20; count += 1) {
      await intruder.channel.send({ type: "broadcast", event: "changed", payload: {} });
    }
    await pause(500);
    expect(seen.changes).toBe(before + 1);
    await vi.waitFor(() => expect(seen.changes).toBe(before + 2), WAIT);
    await pause(2_200);
    expect(seen.changes).toBe(before + 2);
  });

  test("avisa quando a conexão cai e volta, e manda buscar de novo", async () => {
    const { hostname, port } = new URL(local.url);
    const open = new Set<Socket>();
    let isDown = false;
    const proxy = createServer((incoming) => {
      if (isDown) return void incoming.destroy();
      const outgoing = connect(Number(port), hostname);
      for (const [from, to] of [[incoming, outgoing], [outgoing, incoming]]) {
        open.add(from);
        from.on("error", () => {}).on("close", () => to.destroy());
        from.pipe(to);
      }
    });
    const cut = () => open.forEach((socket) => socket.destroy());
    cleanups.push(() => {
      cut();
      proxy.close();
    });
    proxy.listen(0, "127.0.0.1");
    await once(proxy, "listening");
    const address = proxy.address() as { port: number };

    const { token } = createOrder();
    // O endereço é lido na hora do `listen`: não há espera entre trocar e devolver.
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", `http://127.0.0.1:${address.port}`);
    const seen = watch({ topic: `pedido:${token}` });
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
    await vi.waitFor(() => expect(seen.connections).toEqual([true]), WAIT);
    const before = seen.changes;

    isDown = true;
    cut();
    await vi.waitFor(() => expect(seen.connections).toEqual([true, false]), WAIT);
    await pause(1_500);
    isDown = false;

    await vi.waitFor(() => expect(seen.connections).toEqual([true, false, true]), WAIT);
    await vi.waitFor(() => expect(seen.changes).toBeGreaterThan(before), WAIT);
    seen.stop();
  });

  test("depois de parar, não chega mais nada", async () => {
    const { id, token } = createOrder();
    const stopped = watch({ topic: `pedido:${token}` });
    const early = watch({ topic: `pedido:${token}` });
    early.stop();
    const control = watch({ topic: `pedido:${token}` });
    await vi.waitFor(() => {
      expect(stopped.connections).toEqual([true]);
      expect(control.connections).toEqual([true]);
    }, WAIT);
    stopped.stop();
    const before = { ...stopped, connections: [...stopped.connections] };
    await pause(2_200);
    const changes = control.changes;

    togglePayment(id);

    await vi.waitFor(() => expect(control.changes).toBeGreaterThan(changes), WAIT);
    await pause(300);
    expect(stopped).toEqual(before);
    expect(early).toMatchObject({ changes: 0, connections: [] });
  });

  test("troca o token perto de vencer e reabre o canal que o servidor fechar", async () => {
    const own = (await accessToken(await createAccount("admin"))).access_token;
    const outsider = (await accessToken(common)).access_token;
    const inSeconds = (seconds: number) => Date.now() / 1000 + seconds;
    // O segundo é de quem não é administrador: ao recebê-lo, o servidor fecha o canal.
    const answers = [
      { token: own, expiresAt: inSeconds(60) },
      { token: outsider, expiresAt: inSeconds(3600) },
      { token: own, expiresAt: inSeconds(3600) },
    ];
    // Sem `vi.fn`: o teste que começa ao lado zera a contagem dos mocks.
    let calls = 0;
    const getToken = async () => answers[Math.min(calls++, answers.length - 1)];

    const seen = watch({ topic: "painel", getToken });

    await vi.waitFor(() => expect(seen.connections).toEqual([true]), WAIT);
    // No batimento seguinte (25 s) o token novo vai ao canal.
    await vi.waitFor(
      () => expect(seen.connections).toEqual([true, false, true]),
      { timeout: 45_000, interval: 100 },
    );
    expect(calls).toBe(3);
    seen.stop();
  }, 60_000);

  test("sem o Realtime, o pedido é gravado e muda do mesmo jeito", async () => {
    const [id, token] = [randomUUID(), randomUUID()];
    const claims = JSON.stringify({ sub: await userId(otherAdmin) });
    // Desfeito no fim: a função volta ao lugar.
    const result = sql(
      `begin;
       alter function realtime.send(jsonb, text, text, boolean) rename to send_off;
       set local role postgres;
       insert into public.orders (id, public_token, idempotency_key, customer_name, customer_phone,
           fulfillment, subtotal_cents, discount_cents, delivery_fee_cents, total_cents, payment_method)
         values ('${id}', '${token}', gen_random_uuid(), 'Pessoa de prova', '11912345678',
           'pickup', 100, 0, 0, 100, 'cash');
       select set_config('request.jwt.claims', '${claims}', true) is not null;
       select public.set_order_status('${id}', 'pending', 'confirmed') ->> 'result';
       select public.set_payment_status('${id}', 'paid') ->> 'result';
       select status, payment_status from public.orders where id = '${id}';
       select count(*) from realtime.messages where topic = 'pedido:${token}';
       rollback;`,
      "supabase_admin",
    );

    expect(result.split(/\r?\n/)).toEqual(["t", "ok", "ok", "confirmed|paid", "0"]);
    expect(
      sql("select to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null;"),
    ).toBe("t");
  });
});
