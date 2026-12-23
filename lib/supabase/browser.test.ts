// O que o banco local não deixa provar em pouco tempo: relógio e biblioteca são de mentira.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { listen } from "./browser";

const fake = vi.hoisted(() => ({
  accessToken: undefined as undefined | (() => Promise<string | null>),
  status: (() => {}) as (status: string) => void,
  channels: 0,
  setAuth: vi.fn(),
  disconnect: vi.fn(),
  broken: false,
}));

vi.mock("@supabase/supabase-js", () => ({
  RealtimeClient: class {
    constructor(
      _url: string,
      options: { accessToken?: () => Promise<string | null> },
    ) {
      if (fake.broken) throw new Error("sem biblioteca");
      fake.accessToken = options.accessToken;
    }
    setAuth = async () => {
      fake.setAuth(await fake.accessToken?.());
    };
    channel() {
      fake.channels += 1;
      const channel = {
        on: () => channel,
        subscribe: (callback: (status: string) => void) => {
          fake.status = callback;
        },
      };
      return channel;
    }
    getChannels = () => [];
    disconnect = fake.disconnect;
  },
}));

const inSeconds = (seconds: number) => Date.now() / 1000 + seconds;
const onChange = vi.fn();
const onConnection = vi.fn();
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
/** O `import()` de dentro do `listen` não é um temporizador. */
const opened = () => vi.waitFor(() => expect(fake.channels).toBe(1));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_exemplo");
  vi.clearAllMocks();
  fake.channels = 0;
  fake.broken = false;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test("sem banco avisa que não há conexão", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");

  listen({ topic: "painel", onChange, onConnection })();

  expect(onConnection).toHaveBeenCalledExactlyOnceWith(false);
});

describe("token", () => {
  test("só é pedido de novo perto de vencer, e o novo vai ao canal", async () => {
    const getToken = vi
      .fn()
      .mockResolvedValueOnce({ token: "um", expiresAt: inSeconds(100) })
      .mockResolvedValue({ token: "dois", expiresAt: inSeconds(3600) });
    const stop = listen({ topic: "painel", getToken, onChange, onConnection });
    await opened();
    expect(fake.setAuth).toHaveBeenLastCalledWith("um");

    expect(await fake.accessToken!()).toBe("um");
    expect(getToken).toHaveBeenCalledTimes(1);

    await tick(25_000);
    await fake.accessToken!();
    await tick();

    expect(getToken).toHaveBeenCalledTimes(2);
    expect(fake.setAuth).toHaveBeenLastCalledWith("dois");
    stop();
  });

  test("falha mantém o anterior", async () => {
    const getToken = vi
      .fn()
      .mockResolvedValueOnce({ token: "um", expiresAt: inSeconds(30) })
      .mockRejectedValue(new Error("rede"));
    const stop = listen({ topic: "painel", getToken, onChange, onConnection });
    await opened();
    await tick(10_000);

    expect(await fake.accessToken!()).toBe("um");
    await tick();
    expect(getToken).toHaveBeenCalledTimes(2);
    stop();
  });

  test("sem o primeiro, não entra no canal e tenta de novo", async () => {
    const getToken = vi
      .fn()
      .mockRejectedValueOnce(new Error("rede"))
      .mockResolvedValue({ token: "um", expiresAt: inSeconds(3600) });
    const stop = listen({ topic: "painel", getToken, onChange, onConnection });
    await vi.waitFor(() => expect(onConnection).toHaveBeenCalledWith(false));
    expect(fake.channels).toBe(0);

    await tick(5_000);
    await opened();
    stop();
  });

  test("busca que nunca responde é abandonada e refeita", async () => {
    const getToken = vi
      .fn()
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValue({ token: "um", expiresAt: inSeconds(3600) });
    const stop = listen({ topic: "painel", getToken, onChange, onConnection });
    await vi.waitFor(() => expect(getToken).toHaveBeenCalled());

    await tick(10_000);
    expect(onConnection).toHaveBeenCalledExactlyOnceWith(false);
    await tick(5_000);
    await opened();
    stop();
  });

  test("parar antes de o token chegar não abre nada", async () => {
    let answer = (value: object) => void value;
    const getToken = vi.fn(
      () => new Promise<never>((done) => (answer = done as typeof answer)),
    );
    const stop = listen({ topic: "painel", getToken, onChange, onConnection });
    await vi.waitFor(() => expect(getToken).toHaveBeenCalled());

    stop();
    answer({ token: "um", expiresAt: inSeconds(3600) });
    await tick(60_000);

    expect(fake.channels).toBe(0);
    expect(onConnection).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

test("falha ao montar o cliente avisa e tenta de novo", async () => {
  fake.broken = true;
  const stop = listen({ topic: "painel", onChange, onConnection });
  await vi.waitFor(() =>
    expect(onConnection).toHaveBeenCalledExactlyOnceWith(false),
  );

  fake.broken = false;
  await tick(5_000);
  await opened();
  stop();
});

test("parar depois de um sinal não deixa temporizador", async () => {
  const stop = listen({ topic: "painel", onChange, onConnection });
  await opened();
  fake.status("SUBSCRIBED");
  fake.status("CLOSED");

  stop();

  expect(vi.getTimerCount()).toBe(0);
  expect(fake.disconnect).toHaveBeenCalled();
});
