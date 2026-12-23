// A chave do pedido em andamento. Fica no aparelho até o pedido ser gravado: recarregar,
// perder a internet ou abrir outra aba repete a chave, e o banco não duplica.
import { parseCart, serializeCart } from "@/lib/cart/cart-storage";
import type { Cart } from "@/types/cart";

export type AttemptStorage = {
  read: () => string | null;
  write: (text: string) => void;
  remove: () => void;
};

/** `sent` são os carrinhos enviados e ainda sem resposta certa. */
type Attempt = { key: string; sent: string[] };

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

export function createAttempt(
  storage: AttemptStorage,
  newKey: () => string = randomKey,
) {
  let memory: Attempt | null = null;
  /** A última gravação falhou: vale a memória. */
  let isUnsaved = false;

  function load(): Attempt | null {
    if (isUnsaved) return memory;
    let text: string | null;
    try {
      text = storage.read();
    } catch {
      return memory;
    }
    return parse(text);
  }

  function save(next: Attempt | null) {
    memory = next;
    try {
      if (next) storage.write(JSON.stringify(next));
      else storage.remove();
      isUnsaved = false;
    } catch {
      isUnsaved = true;
    }
  }

  function current(): Attempt {
    const found = load();
    if (found) return found;
    const fresh = { key: newKey(), sent: [] };
    save(fresh);
    return fresh;
  }

  return {
    /** Ao abrir o checkout, para duas abas dividirem a mesma chave. */
    open: () => current().key,
    /** Antes de enviar. `unanswered` são os envios anteriores a este. */
    start(items: Cart): { key: string; unanswered: Cart[] } {
      const { key, sent } = current();
      const text = serializeCart(items);
      save({ key, sent: sent.includes(text) ? sent : [...sent, text] });
      return { key, unanswered: sent.map(parseCart) };
    },
    /** O banco respondeu que não gravou: nada ficou em aberto. */
    settle() {
      const found = load();
      if (found) save({ key: found.key, sent: [] });
    },
    /** Pedido gravado. False se outra aba já tinha encerrado esta chave. */
    close(key: string): boolean {
      if (load()?.key !== key) return false;
      save(null);
      return true;
    },
  };
}

function parse(text: string | null): Attempt | null {
  try {
    const { key, sent } = JSON.parse(text ?? "") as Partial<Attempt>;
    const isValid =
      typeof key === "string" &&
      UUID.test(key) &&
      Array.isArray(sent) &&
      sent.every((each) => typeof each === "string");
    return isValid ? { key, sent } : null;
  } catch {
    return null;
  }
}
