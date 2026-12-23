// A chave do pedido em andamento. Fica no aparelho até o pedido ser gravado: recarregar,
// perder a internet ou abrir outra aba repete a chave, e o banco não duplica.
// Enviada e sem resposta, vence: quem volta no dia seguinte quer outro pedido, e não ser
// levado ao antigo.

export type AttemptStorage = {
  read: () => string | null;
  write: (value: string) => void;
  remove: () => void;
};

/** Depois disto, um pedido feito já foi entregue. Conta do último envio ou do horário marcado. */
const LIFETIME_MS = 4 * 3_600_000;

/** A chave e, depois de enviada, quando ela vence. */
const STORED = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?: (\d+))?$/i;

/** `crypto.randomUUID` não existe em http, como ao testar no celular pela rede. */
function randomKey(): string {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (
      Number(digit) ^
      (crypto.getRandomValues(new Uint8Array(1))[0] &
        (15 >> (Number(digit) / 4)))
    ).toString(16),
  );
}

export function createAttempt(storage: AttemptStorage) {
  let memory: string | null = null;
  /** A última gravação falhou: vale a memória. */
  let isUnsaved = false;

  function load() {
    let value = memory;
    if (!isUnsaved) {
      try {
        value = storage.read();
      } catch {}
    }
    const [, key, expiresAt] = value?.match(STORED) ?? [];
    return key ? { key, expiresAt: expiresAt ? Number(expiresAt) : null } : null;
  }

  function save(value: string | null) {
    memory = value;
    try {
      if (value) storage.write(value);
      else storage.remove();
      isUnsaved = false;
    } catch {
      isUnsaved = true;
    }
  }

  function loadValid() {
    const found = load();
    const isExpired =
      found !== null && found.expiresAt !== null && found.expiresAt <= Date.now();
    return isExpired ? null : found;
  }

  return {
    /** Ao abrir o checkout, para duas abas dividirem a mesma. */
    getKey(): string {
      const found = loadValid();
      if (found) return found.key;
      const fresh = randomKey();
      save(fresh);
      return fresh;
    },
    /** A que foi enviada e ficou sem resposta: pode ter virado pedido. */
    sentKey(): string | null {
      const found = loadValid();
      return found?.expiresAt ? found.key : null;
    },
    /** Em cada envio: a partir daqui, a chave pode ter virado pedido. */
    keyToSend(scheduledFor: string | null): string {
      const key = this.getKey();
      const start = Math.max(Date.now(), Date.parse(scheduledFor ?? "") || 0);
      // Um envio anterior, para mais tarde, também pode ter chegado.
      const previous = load()?.expiresAt ?? 0;
      save(`${key} ${Math.max(start + LIFETIME_MS, previous)}`);
      return key;
    },
    /** Pedido gravado. False se outra aba já tinha encerrado esta chave. */
    close(key: string): boolean {
      if (load()?.key !== key) return false;
      save(null);
      return true;
    },
  };
}
