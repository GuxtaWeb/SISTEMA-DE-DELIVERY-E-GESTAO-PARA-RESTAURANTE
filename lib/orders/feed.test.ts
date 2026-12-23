import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFeed, SessionLostError } from "./feed";

type Pending = {
  signal: AbortSignal;
  answer: (data: string) => void;
  fail: (error?: unknown) => void;
};

const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

function start() {
  const reads: Pending[] = [];
  const view = new EventTarget();
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as DocumentVisibilityState,
  });
  let signal = () => {};
  const seen = {
    data: vi.fn(),
    live: vi.fn(),
    stuck: vi.fn(),
    lost: vi.fn(),
    unsubscribe: vi.fn(),
  };
  const feed = createFeed<string>({
    load: (abort) =>
      new Promise((answer, reject) => {
        const fail = (error: unknown = new Error("rede")) => reject(error);
        reads.push({ signal: abort, answer, fail });
      }),
    subscribe(onSignal, onConnection) {
      signal = onSignal;
      onConnection(false);
      return seen.unsubscribe;
    },
    onData: seen.data,
    onLive: seen.live,
    onStuck: seen.stuck,
    onLost: seen.lost,
    view,
    page,
  });
  return { feed, reads, view, page, seen, signal: () => signal() };
}

async function answered(reads: Pending[], data = "lista") {
  reads.at(-1)!.answer(data);
  await tick();
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("quando lê", () => {
  test("ao começar, e avisa o tempo real", async () => {
    const { reads, seen } = start();

    expect(reads).toHaveLength(1);
    expect(seen.live).toHaveBeenCalledWith(false);
    await answered(reads);
    expect(seen.data).toHaveBeenCalledWith("lista");
    expect(seen.stuck).toHaveBeenLastCalledWith(false);
  });

  test("a cada 30 segundos, mesmo depois de falha", async () => {
    const { reads } = start();
    reads[0].fail();

    await tick(30_000);
    expect(reads).toHaveLength(2);
    reads[1].fail();
    await tick(30_000);
    expect(reads).toHaveLength(3);
  });

  test("a cada sinal e a cada volta do aparelho", async () => {
    const { reads, view, page, signal } = start();
    await answered(reads);

    const causes = [
      signal,
      () => view.dispatchEvent(new Event("online")),
      () => view.dispatchEvent(new Event("pageshow")),
      () => page.dispatchEvent(new Event("visibilitychange")),
    ];
    for (const cause of causes) {
      const before = reads.length;
      cause();
      expect(reads).toHaveLength(before + 1);
      await answered(reads);
    }

    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(reads).toHaveLength(5);
  });

  test("uma por vez: o que chega durante vira uma só, no fim", async () => {
    const { reads, signal } = start();
    signal();
    signal();
    signal();
    expect(reads).toHaveLength(1);

    await answered(reads);
    expect(reads).toHaveLength(2);
    await answered(reads);
    expect(reads).toHaveLength(2);
  });
});

describe("falhas", () => {
  test("passou do prazo: desiste, avisa e a primeira boa limpa", async () => {
    const { reads, seen } = start();

    await tick(12_000);
    expect(reads[0].signal.aborted).toBe(true);
    expect(seen.stuck).toHaveBeenLastCalledWith(true);

    await tick(18_000);
    await answered(reads);
    expect(seen.stuck).toHaveBeenLastCalledWith(false);
  });

  test("sem internet avisa na hora", () => {
    const { view, seen } = start();
    view.dispatchEvent(new Event("offline"));

    expect(seen.stuck).toHaveBeenCalledWith(true);
  });

  test("sessão perdida para tudo", async () => {
    const { reads, seen } = start();
    reads[0].fail(new SessionLostError());
    await tick(60_000);

    expect(seen.lost).toHaveBeenCalledOnce();
    expect(seen.unsubscribe).toHaveBeenCalledOnce();
    expect(reads).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("mudança salva ou outro dia", () => {
  test("a resposta que começou antes é descartada e refeita", async () => {
    const { feed, reads, seen } = start();
    const fresh = feed.renew();
    await tick();

    expect(reads[0].signal.aborted).toBe(true);
    reads[0].answer("velha");
    await answered(reads, "nova");

    expect(await fresh).toBe("nova");
    expect(seen.data.mock.calls).toEqual([["nova"]]);
    expect(seen.stuck).not.toHaveBeenCalledWith(true);
  });

  test("quem pede durante uma leitura recebe a seguinte; na falha, nulo", async () => {
    const { feed, reads } = start();
    const next = feed.refresh();
    await answered(reads, "de antes");
    reads[1].fail();

    expect(await next).toBeNull();
  });
});

test("parar tira temporizadores, ouvintes, canal e a leitura em curso", async () => {
  const { feed, reads, view, seen, signal } = start();
  const next = feed.refresh();
  feed.stop();

  expect(reads[0].signal.aborted).toBe(true);
  view.dispatchEvent(new Event("online"));
  signal();
  await tick(60_000);

  expect(await next).toBeNull();
  expect(await feed.refresh()).toBeNull();
  expect(reads).toHaveLength(1);
  expect(seen.unsubscribe).toHaveBeenCalledOnce();
  expect(seen.data).not.toHaveBeenCalled();
  expect(seen.stuck).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
