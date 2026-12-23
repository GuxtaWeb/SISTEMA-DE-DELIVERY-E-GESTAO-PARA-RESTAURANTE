/*
 * O motor que mantém a lista em dia: a cada sinal, a cada 30 segundos e quando o
 * aparelho volta. Uma leitura por vez, com prazo.
 */

const EVERY_MS = 30_000;
const DEADLINE_MS = 12_000;

/** A leitura descobriu que a sessão ou o papel acabou. */
export class SessionLostError extends Error {}

type Page = EventTarget & { visibilityState: DocumentVisibilityState };

export type FeedOptions<Data> = {
  load: (signal: AbortSignal) => Promise<Data>;
  /** O tempo real: devolve a função que para de escutar. */
  subscribe: (
    onSignal: () => void,
    onConnection: (isLive: boolean) => void,
  ) => () => void;
  onData: (data: Data) => void;
  onLive: (isLive: boolean) => void;
  onStuck: (isStuck: boolean) => void;
  onLost: () => void;
  view?: EventTarget;
  page?: Page;
};

export function createFeed<Data>({
  load,
  subscribe,
  onData,
  onLive,
  onStuck,
  onLost,
  view = window,
  page = document,
}: FeedOptions<Data>) {
  let waiting: ((data: Data | null) => void)[] = [];
  let current: AbortController | null = null;
  let version = 0;
  let isStopped = false;
  const events = new AbortController();

  /** A promessa é da primeira leitura que começar de agora em diante. */
  function refresh(): Promise<Data | null> {
    if (isStopped) return Promise.resolve(null);
    return new Promise((resolve) => {
      waiting.push(resolve);
      if (!current) void run();
    });
  }

  /** O que está sendo lido ficou velho: mudou um pedido ou o dia. */
  function renew() {
    version += 1;
    current?.abort();
    return refresh();
  }

  function loadInTime(controller: AbortController) {
    const { signal } = controller;
    const timer = setTimeout(() => controller.abort(), DEADLINE_MS);
    const aborted = new Promise<never>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason));
    });
    return Promise.race([load(signal), aborted]).finally(() =>
      clearTimeout(timer),
    );
  }

  async function run() {
    while (!isStopped && waiting.length > 0) {
      const takers = waiting;
      waiting = [];
      const startedAt = version;
      current = new AbortController();

      let data: Data | null = null;
      let failure: unknown;
      try {
        data = await loadInTime(current);
      } catch (error) {
        failure = error;
      }

      // Começou antes de uma mudança: traria o pedido de volta à etapa anterior.
      if (!isStopped && startedAt !== version) {
        waiting.unshift(...takers);
        continue;
      }
      if (!isStopped) {
        if (failure instanceof SessionLostError) {
          stop();
          onLost();
        } else if (failure) onStuck(true);
        else {
          onStuck(false);
          onData(data!);
        }
      }
      for (const resolve of takers) resolve(data);
    }
    current = null;
  }

  const { signal } = events;
  const ask = () => void refresh();
  view.addEventListener("online", ask, { signal });
  view.addEventListener("pageshow", ask, { signal });
  view.addEventListener("offline", () => onStuck(true), { signal });
  page.addEventListener(
    "visibilitychange",
    () => page.visibilityState === "visible" && ask(),
    { signal },
  );
  // Sempre, com ou sem tempo real: o sinal pode se perder.
  const timer = setInterval(ask, EVERY_MS);
  const unsubscribe = subscribe(ask, onLive);
  ask();

  function stop() {
    if (isStopped) return;
    isStopped = true;
    clearInterval(timer);
    events.abort();
    unsubscribe();
    current?.abort();
    for (const resolve of waiting.splice(0)) resolve(null);
  }

  return { refresh, renew, stop };
}
