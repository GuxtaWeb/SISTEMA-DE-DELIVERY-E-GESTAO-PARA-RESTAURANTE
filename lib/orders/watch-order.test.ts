import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { watchOrder } from "./watch-order";

const fake = vi.hoisted(() => ({
  signal: () => {},
  topic: "",
  stop: vi.fn(),
}));

vi.mock("@/lib/supabase/browser", () => ({
  listen: ({ topic, onChange }: { topic: string; onChange: () => void }) => {
    fake.topic = topic;
    fake.signal = onChange;
    return fake.stop;
  },
}));

const answer = () => Promise.resolve(Response.json({ number: 1 }));
const request = vi.fn<typeof fetch>();
const onOrder = vi.fn();
const onUpdating = vi.fn();
let page: EventTarget & { hidden: boolean };
let stop: () => void;

const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const show = (isShown: boolean) => {
  page.hidden = !isShown;
  page.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => {
  vi.useFakeTimers();
  page = Object.assign(new EventTarget(), { hidden: false });
  request.mockReset().mockImplementation(answer);
  onOrder.mockReset();
  onUpdating.mockReset();
  fake.stop.mockReset();
  vi.stubGlobal("document", page);
  vi.stubGlobal("fetch", request);
  stop = watchOrder({ token: "t", onOrder, onUpdating });
});

afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("escuta o canal do pedido, e o sinal busca na hora", async () => {
  expect(fake.topic).toBe("pedido:t");

  fake.signal();
  await wait();

  expect(request).toHaveBeenCalledWith("/pedido/t/agora", expect.anything());
  expect(onOrder).toHaveBeenCalledWith({ number: 1 });
  expect(onUpdating.mock.calls).toEqual([[true], [false]]);
});

test("sem sinal, consulta 30 s depois da última resposta", async () => {
  await wait(29_999);
  expect(request).not.toHaveBeenCalled();
  await wait(1);
  expect(request).toHaveBeenCalledTimes(1);

  await wait(20_000);
  fake.signal();
  await wait(29_999);
  expect(request).toHaveBeenCalledTimes(2);
  await wait(1);
  expect(request).toHaveBeenCalledTimes(3);
});

test("uma busca por vez: os sinais do meio viram uma só depois", async () => {
  let finish: (response: Response) => void = () => {};
  request.mockImplementationOnce(
    () => new Promise((resolve) => (finish = resolve)),
  );

  fake.signal();
  fake.signal();
  fake.signal();
  expect(request).toHaveBeenCalledTimes(1);
  finish(Response.json({ number: 1 }));
  await wait();

  expect(request).toHaveBeenCalledTimes(2);
});

test("aba oculta não busca, e busca ao voltar", async () => {
  show(false);
  fake.signal();
  await wait(60_000);
  expect(request).not.toHaveBeenCalled();

  show(true);
  await wait();
  expect(request).toHaveBeenCalledTimes(1);
});

test.each([
  ["sem rede", () => Promise.reject(new TypeError("offline"))],
  ["com erro", () => Promise.resolve(new Response(null, { status: 503 }))],
  ["barrada", () => Promise.resolve(new Response(null, { status: 429 }))],
])("%s, mantém o que há e tenta de novo", async (_, failure) => {
  request.mockImplementationOnce(failure);

  fake.signal();
  await wait();
  expect(onOrder).not.toHaveBeenCalled();
  expect(onUpdating).toHaveBeenLastCalledWith(false);

  await wait(30_000);
  expect(onOrder).toHaveBeenCalledTimes(1);
});

test("busca que não responde é abandonada em 10 s", async () => {
  request.mockImplementationOnce(
    (_, init) =>
      new Promise((_, reject) =>
        init!.signal!.addEventListener("abort", () => reject(new Error())),
      ),
  );

  fake.signal();
  await wait(10_000);

  expect(onUpdating).toHaveBeenLastCalledWith(false);
});

test("parado, não busca nem avisa mais", async () => {
  stop();
  fake.signal = () => {};
  show(true);
  await wait(60_000);

  expect(fake.stop).toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});
