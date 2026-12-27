import { cardStyle } from "@/components/admin/dashboard/figure-card";
import {
  compare,
  countDays,
  financeReport,
  type DayRange,
  type FinanceSums,
} from "@/lib/calculations/finance";
import { formatBRL } from "@/lib/calculations/money";
import { changeText, rangeText, signedBRL } from "@/lib/panel/finance-text";
import { countText } from "@/lib/utils/count";
import type { Cents } from "@/types/order";
import { ChartCard } from "./chart-card";
import { NumbersTable } from "./numbers-table";

export type ComparedPeriod = { range: DayRange; sums: FinanceSums };

// Com contraste forçado escuro, o cinza se perderia no fundo.
const COLORS = [
  "bg-primary",
  "bg-muted-foreground/70 forced-colors:bg-[CanvasText]",
];

/** Datas à escolha podem vir depois das atuais: "anterior" mentiria. */
const NAMES = {
  previous: {
    label: "Anterior",
    where: "no período anterior",
    caption: "o anterior",
  },
  chosen: {
    label: "Outras datas",
    where: "nas outras datas",
    caption: "outras datas",
  },
};

const hasNothing = ({ sums }: ComparedPeriod) =>
  sums.completedOrders === 0 && sums.expenseCents === 0;

/** No máximo dois blocos por linha: com três, o resultado ficaria sozinho. */
const pairsStyle =
  "grid grid-cols-[repeat(auto-fit,minmax(min(max(11rem,34%),100%),1fr))] gap-2";

export function PeriodComparison({
  current,
  previous,
  isChosen = false,
}: {
  current: ComparedPeriod;
  previous: ComparedPeriod;
  /** As datas do segundo período foram escolhidas à mão. */
  isChosen?: boolean;
}) {
  const other = NAMES[isChosen ? "chosen" : "previous"];
  const sides = [
    { label: "Atual", where: "no período atual", color: COLORS[0] },
    { ...other, color: COLORS[1] },
  ];
  const days = [current, previous].map(({ range }) => countDays(range));
  const reports = [current, previous].map(({ sums }) => financeReport(sums));
  const indicators = (
    [
      ["Receita de vendas", "salesCents"],
      ["Taxas de entrega", "deliveryFeeCents"],
      ["Despesas", "expenseCents"],
      ["Resultado operacional estimado", "operatingResultCents"],
    ] as const
  ).map(([name, key]) => ({
    name,
    values: [reports[0][key], reports[1][key]] as const,
  }));

  const countRow = (
    name: string,
    key: "completedOrders" | "cancelledOrders",
  ): string[] => {
    const [now, before] = [reports[0][key], reports[1][key]];
    const difference = now - before;
    return [
      name,
      countText(now),
      countText(before),
      `${difference > 0 ? "+" : ""}${countText(difference)}`,
      changeText(now, before),
    ];
  };
  const moneyRow = (name: string, now: Cents, before: Cents): string[] => [
    name,
    formatBRL(now),
    formatBRL(before),
    signedBRL(compare(now, before).differenceCents),
    changeText(now, before),
  ];
  const tickets = reports.map((report) => report.averageTicketCents);
  const [ticketNow, ticketBefore] = tickets;

  // Uma escala só para os quatro blocos, com o zero na mesma altura.
  const all = indicators.flatMap((indicator) => indicator.values);
  const top = Math.max(0, ...all);
  const span = top - Math.min(0, ...all) || 1;

  return (
    <ChartCard
      title="Comparação de períodos"
      empty={
        hasNothing(current) &&
        hasNothing(previous) &&
        `Nenhuma venda nem despesa nos dois períodos: ${rangeText(current.range)}, e ${rangeText(previous.range)}`
      }
    >
      <ul className="flex flex-col gap-1 text-sm">
        {[current, previous].map(({ range }, side) => (
          <li key={side} className="flex items-baseline gap-2">
            <Swatch color={sides[side].color} />
            <span>
              {sides[side].label}: {rangeText(range)}
            </span>
          </li>
        ))}
      </ul>
      {days[0] !== days[1] && (
        <p className="text-sm font-semibold">
          Os períodos têm quantidades de dias diferentes: {daysText(days[0])} no
          atual e {daysText(days[1])} {other.where}.
        </p>
      )}

      <ul aria-hidden="true" className={pairsStyle}>
        {indicators.map(({ name, values }) => (
          // Linhas partilhadas: um nome em duas linhas não desalinha o zero.
          <li
            key={name}
            className={`${cardStyle} row-span-3 grid grid-rows-subgrid gap-2`}
          >
            <p className="text-sm font-semibold">{name}</p>
            <Columns values={values} top={top} span={span} />
            <div className="text-sm tabular-nums">
              {values.map((cents, side) => (
                <p key={side} className="flex items-baseline gap-2">
                  <Swatch color={sides[side].color} />
                  <span>
                    {sides[side].label}:{" "}
                    {/* O sinal de menos não fica sozinho no fim da linha. */}
                    <span className="inline-block">{formatBRL(cents)}</span>
                  </span>
                </p>
              ))}
              <p>Variação: {changeText(...values)}</p>
            </div>
          </li>
        ))}
      </ul>

      {reports.map(
        ({ operatingResultCents }, side) =>
          operatingResultCents < 0 && (
            <p key={side} className="font-semibold">
              Resultado negativo {sides[side].where}: faltaram{" "}
              {formatBRL(-operatingResultCents)} para cobrir as despesas.
            </p>
          ),
      )}
      <p className="text-sm text-muted-foreground">
        Resultado operacional estimado = receita de vendas + taxas de entrega −
        despesas.
      </p>

      <NumbersTable
        about="da comparação"
        caption={`Período atual, ${rangeText(current.range)}, comparado com ${other.caption}, ${rangeText(previous.range)}`}
        columns={["Indicador", "Atual", other.label, "Diferença", "Variação"]}
        rows={[
          moneyRow(
            "Faturamento bruto",
            reports[0].grossCents,
            reports[1].grossCents,
          ),
          moneyRow(
            "Descontos",
            reports[0].discountCents,
            reports[1].discountCents,
          ),
          ...indicators.map(({ name, values }) => moneyRow(name, ...values)),
          countRow("Vendas concluídas", "completedOrders"),
          countRow("Pedidos cancelados", "cancelledOrders"),
          ticketNow !== null && ticketBefore !== null
            ? moneyRow("Ticket médio", ticketNow, ticketBefore)
            : [
                "Ticket médio",
                ...tickets.map((cents) =>
                  cents === null ? "sem venda" : formatBRL(cents),
                ),
                "—",
                "falta venda para comparar",
              ],
        ]}
      />
    </ChartCard>
  );
}

const daysText = (days: number) => (days === 1 ? "1 dia" : `${days} dias`);

function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className={`size-3 shrink-0 rounded-sm forced-color-adjust-none ${color}`}
    />
  );
}

/** Duas colunas que saem da linha do zero: para cima, ou para baixo. */
function Columns({
  values,
  top,
  span,
}: {
  values: readonly Cents[];
  top: Cents;
  span: Cents;
}) {
  const zero = (top / span) * 100;

  return (
    <div className="relative h-32 forced-color-adjust-none">
      <div className="flex h-full justify-center gap-0.5">
        {values.map((cents, side) => (
          <div key={side} className="relative w-6">
            {cents !== 0 && (
              <div
                className={`absolute inset-x-0 min-h-0.5 ${cents > 0 ? "rounded-t" : "rounded-b"} ${COLORS[side]}`}
                style={{
                  height: `${(Math.abs(cents) / span) * 100}%`,
                  ...(cents > 0
                    ? { bottom: `${100 - zero}%` }
                    : { top: `${zero}%` }),
                }}
              />
            )}
          </div>
        ))}
      </div>
      <div
        className="absolute inset-x-0 h-px bg-muted-foreground"
        style={{ top: `${zero}%` }}
      />
    </div>
  );
}
