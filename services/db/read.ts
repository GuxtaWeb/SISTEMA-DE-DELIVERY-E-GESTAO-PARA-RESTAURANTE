/* O que os leitores do banco dividem. */

/**
 * Validade no cache. Com `expire` de um ano, se o banco sair do ar, a última
 * versão boa continua sendo servida.
 */
export const cacheTimes = { stale: 300, expire: 365 * 24 * 60 * 60 };

/** A API corta a resposta nesse tanto de linhas, sem avisar. */
const PAGE_SIZE = 1000;

type Response<Row> = {
  data: Row | null;
  error: { message: string; code?: string } | null;
  status: number;
};

/** Os dados, ou um erro que diz a tabela. */
export function unwrap<Row>(
  table: string,
  { data, error, status }: Response<Row>,
): Row {
  if (!error && data !== null) return data;

  // Sem `code`, a mensagem é o corpo cru, que pode trazer o endereço.
  const reason = !error
    ? "resposta sem dados"
    : error.code === undefined
      ? "resposta que não é JSON"
      : error.message;
  throw new Error(`Não deu para ler ${table} (status ${status}): ${reason}`);
}

/**
 * Todas as linhas da tabela, ou erro: lista cortada nunca passa. `query` pede
 * `count: "exact"` e ordena por uma chave única.
 */
export async function readAll<Row>(
  table: string,
  query: () => {
    range(
      from: number,
      to: number,
    ): PromiseLike<Response<Row[]> & { count: number | null }>;
  },
): Promise<Row[]> {
  const rows: Row[] = [];
  let total: number | null = null;

  do {
    const response = await query().range(
      rows.length,
      rows.length + PAGE_SIZE - 1,
    );
    const page = unwrap(table, response);
    const { count } = response;
    total ??= count;
    const isCut =
      count === null ||
      count !== total ||
      (page.length === 0 && rows.length < count);
    rows.push(...page);
    if (isCut || rows.length > total!) {
      throw new Error(`Não deu para ler ${table}: a lista veio incompleta`);
    }
  } while (rows.length < total!);

  return rows;
}

/**
 * Uma edição no meio da leitura faz uma linha apontar para outra que não veio:
 * lê tudo de novo, uma vez.
 */
export async function retryOnce<Value>(
  read: () => Promise<Value>,
): Promise<Value> {
  try {
    return await read();
  } catch {
    return read();
  }
}
