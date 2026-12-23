// Escuta um canal do tempo real no navegador. A biblioteca só é baixada quando alguém escuta.
import type { RealtimeChannel, RealtimeClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

/** O servidor renova a sessão quando faltam menos de 90 s. */
const RENEW_BEFORE_SECONDS = 80;
const MIN_TOKEN_INTERVAL_MS = 5_000;
/** Sem prazo, uma busca que nunca responde calaria a escuta para sempre. */
const TOKEN_TIMEOUT_MS = 10_000;
const RETRY_MS = 5_000;
/** Quem conhece o link pode mandar sinal falso: no máximo uma busca a cada janela. */
const SIGNAL_WINDOW_MS = 2_000;

type GetToken = () => Promise<{ token: string; expiresAt: number }>;

/** Guarda o token: o cliente o pede a cada batimento. Na falha, fica o anterior. */
function keepToken(getToken: GetToken) {
  let value: string | null = null;
  let expiresAt = 0;
  let isStale = false;
  let fetchedAt = -Infinity;
  let pending: Promise<void> | undefined;

  return {
    get value() {
      return value;
    },
    isDue: () =>
      isStale || expiresAt - Date.now() / 1000 < RENEW_BEFORE_SECONDS,
    canFetch: () => Date.now() - fetchedAt >= MIN_TOKEN_INTERVAL_MS,
    /** O servidor recusou: mesmo que o relógio daqui diga que ainda vale. */
    discard() {
      isStale = true;
    },
    fetch() {
      if (pending) return pending;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(reject, TOKEN_TIMEOUT_MS);
      });
      fetchedAt = Date.now();
      pending = Promise.race([Promise.resolve().then(getToken), timeout])
        .then(
          (answer) => {
            ({ token: value, expiresAt } = answer);
            isStale = false;
          },
          () => {},
        )
        .finally(() => {
          clearTimeout(timer);
          pending = undefined;
        });
      return pending;
    },
  };
}

/** Devolve a função que para de escutar. */
export function listen({
  topic,
  getToken,
  onChange,
  onConnection,
}: {
  topic: string;
  /** Só para canal privado. */
  getToken?: GetToken;
  /** Algo pode ter mudado: busque de novo. Vem a cada sinal e a cada conexão. */
  onChange: () => void;
  onConnection: (isConnected: boolean) => void;
}): () => void {
  const env = getSupabaseEnv();
  if (!env) {
    onConnection(false);
    return () => {};
  }

  const token = getToken && keepToken(getToken);
  let client: RealtimeClient | undefined;
  let channel: RealtimeChannel | undefined;
  let isStopped = false;
  let isConnected: boolean | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let cooldown: ReturnType<typeof setTimeout> | undefined;
  let hasPendingSignal = false;

  function report(value: boolean) {
    if (value === isConnected) return;
    isConnected = value;
    onConnection(value);
  }

  // O primeiro passa na hora; o que chegar na janela vira um só, no fim dela.
  function signal() {
    if (cooldown) {
      hasPendingSignal = true;
      return;
    }
    cooldown = setTimeout(() => {
      cooldown = undefined;
      if (!hasPendingSignal) return;
      hasPendingSignal = false;
      signal();
    }, SIGNAL_WINDOW_MS);
    onChange();
  }

  /** Chamada pelo cliente: não espera a rede, e o token novo vai ao canal quando chega. */
  async function accessToken() {
    if (token!.isDue() && token!.canFetch()) {
      const before = token!.value;
      void token!.fetch().then(() => {
        if (isStopped || token!.value === before) return;
        client!.setAuth().catch(() => {});
      });
    }
    return token!.value;
  }

  function reopenLater() {
    report(false);
    retry = setTimeout(open, RETRY_MS);
  }

  async function open() {
    try {
      const { RealtimeClient } = await import("@supabase/supabase-js");
      if (isStopped) return;
      client ??= new RealtimeClient(
        `${env!.url.replace(/^http/, "ws")}/realtime/v1`,
        {
          params: { apikey: env!.publishableKey },
          ...(token && { accessToken }),
        },
      );
      if (token) {
        if (token.isDue()) await token.fetch();
        if (isStopped) return;
        if (!token.value) return reopenLater();
        // Antes de entrar no canal: sem token, a entrada é recusada.
        await client.setAuth();
        if (isStopped) return;
      }

      const current = client.channel(topic, {
        config: { private: Boolean(token) },
      });
      channel = current;
      current.on("broadcast", { event: "changed" }, signal);
      current.subscribe((status) => {
        if (isStopped || current !== channel) return;
        if (status === "SUBSCRIBED") {
          report(true);
          // O que mudou enquanto estava fora.
          signal();
          return;
        }
        token?.discard();
        // Fechado pelo servidor, o cliente remove o canal e não volta sozinho.
        if (status === "CLOSED") {
          channel = undefined;
          reopenLater();
        } else report(false);
      });
    } catch {
      if (!isStopped) reopenLater();
    }
  }

  void open();

  return () => {
    isStopped = true;
    clearTimeout(retry);
    clearTimeout(cooldown);
    for (const each of client?.getChannels() ?? []) each.teardown();
    void client?.disconnect();
  };
}
