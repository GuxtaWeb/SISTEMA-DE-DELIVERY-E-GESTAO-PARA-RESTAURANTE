// A chave do pedido em andamento. Fica no aparelho até o pedido ser gravado: recarregar,
// perder a internet ou abrir outra aba repete a chave, e o banco não duplica.

export type AttemptStorage = {
  read: () => string | null;
  write: (key: string) => void;
  remove: () => void;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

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

  function load(): string | null {
    if (isUnsaved) return memory;
    try {
      const key = storage.read();
      return key && UUID.test(key) ? key : null;
    } catch {
      return memory;
    }
  }

  function save(key: string | null) {
    memory = key;
    try {
      if (key) storage.write(key);
      else storage.remove();
      isUnsaved = false;
    } catch {
      isUnsaved = true;
    }
  }

  return {
    /** Ao abrir o checkout, para duas abas dividirem a mesma, e em cada envio. */
    getKey(): string {
      const found = load();
      if (found) return found;
      const fresh = randomKey();
      save(fresh);
      return fresh;
    },
    /** Pedido gravado. False se outra aba já tinha encerrado esta chave. */
    close(key: string): boolean {
      if (load() !== key) return false;
      save(null);
      return true;
    },
  };
}
