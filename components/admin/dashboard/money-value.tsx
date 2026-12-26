import { formatBRL } from "@/lib/calculations/money";
import type { Cents } from "@/types/order";
import { ReadFailed } from "./read-failed";

export const figureStyle = "text-2xl font-semibold tabular-nums";

/** Nulo é leitura que falhou: nenhum número no lugar. */
export function MoneyValue({ cents }: { cents: Cents | null }) {
  return cents === null ? (
    <ReadFailed />
  ) : (
    <p className={figureStyle}>{formatBRL(cents)}</p>
  );
}
