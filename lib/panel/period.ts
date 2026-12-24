import { isLocalDateTime } from "@/lib/calculations/local-time";
import { nextDay } from "@/lib/orders/day";

/* Os períodos do início do painel. Dias "AAAA-MM-DD", no fuso do restaurante. */

export const periodOptions = [
  { key: "hoje", label: "Hoje" },
  { key: "ontem", label: "Ontem" },
  { key: "7-dias", label: "7 dias" },
  { key: "30-dias", label: "30 dias" },
  { key: "mes", label: "Este mês" },
  { key: "personalizado", label: "Escolher datas" },
] as const;

export type PeriodKey = (typeof periodOptions)[number]["key"];

export type Period = {
  key: PeriodKey;
  /** Os dois dias contam. Com `error`, é o que foi digitado. */
  from: string;
  to: string;
  /** O motivo da recusa, pronto para a tela. */
  error?: string;
};

/** O mesmo teto de `sales_summary`, no banco. */
const MAX_DAYS = 366;

type Param = string | string[] | undefined;

const text = (value: Param) => (typeof value === "string" ? value.trim() : "");

/** Um dia que existe, de 2000 em diante. */
const isDay = (day: string) => isLocalDateTime(`${day}T00:00`);

function refusal(from: string, to: string, today: string): string | null {
  if (!from || !to) return "Escolha a data de início e a de fim.";
  if (!isDay(from) || !isDay(to)) {
    return "Uma das datas não existe. Confira o dia e o mês.";
  }
  if (to < from) return "A data de fim vem antes da de início.";
  if (to > today) return "O período vai só até hoje.";
  if (nextDay(from, MAX_DAYS) <= to) {
    return "O período pode ter até um ano. Escolha datas mais próximas.";
  }
  return null;
}

/** O período pedido no endereço da página. Um que não existe é hoje. */
export function readPeriod(
  query: { periodo?: Param; de?: Param; ate?: Param },
  today: string,
): Period {
  switch (text(query.periodo)) {
    case "ontem": {
      const yesterday = nextDay(today, -1);
      return { key: "ontem", from: yesterday, to: yesterday };
    }
    case "7-dias":
      return { key: "7-dias", from: nextDay(today, -6), to: today };
    case "30-dias":
      return { key: "30-dias", from: nextDay(today, -29), to: today };
    case "mes":
      return { key: "mes", from: `${today.slice(0, 8)}01`, to: today };
    case "personalizado": {
      const from = text(query.de);
      const to = text(query.ate);
      const error = refusal(from, to, today);
      return { key: "personalizado", from, to, ...(error && { error }) };
    }
    default:
      return { key: "hoje", from: today, to: today };
  }
}

const formatDay = (day: string) => day.split("-").reverse().join("/");

export function periodTitle({ key, from, to }: Period): string {
  const days =
    from === to
      ? formatDay(from)
      : `de ${formatDay(from)} a ${formatDay(to)}`;
  if (key === "personalizado") return days.replace(/^de/, "De");
  return `${periodOptions.find((option) => option.key === key)!.label}, ${days}`;
}
