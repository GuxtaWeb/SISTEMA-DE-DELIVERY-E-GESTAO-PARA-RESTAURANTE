import { cardStyle } from "@/components/admin/dashboard/figure-card";
import {
  compare,
  financeReport,
  type DayRange,
  type FinanceSums,
} from "@/lib/calculations/finance";
import { formatBRL } from "@/lib/calculations/money";
import { changeText, rangeText, signedBRL } from "@/lib/panel/finance-text";
import type { Cents } from "@/types/order";
import { ChartCard } from "./chart-card";
import { NumbersTable } from "./numbers-table";

export type ComparedPeriod = { range: DayRange; sums: FinanceSums };

// Com contraste forçado escuro, o cinza se perderia no fundo.
const SIDES = [
  { label: "Atual", color: "bg-primary" },
  {
    label: "Anterior",
    color: "bg-muted-foreground/70 forced-colors:bg-[CanvasText]",
  },
];

const hasNothing = ({ sums }: ComparedPeriod) =>
  sums.completedOrders === 0 && sums.expenseCents === 0;

/** No máximo dois blocos por linha: com três, o resultado ficaria sozinho. */
const pairsStyle =
  "grid grid-cols-[repeat(auto-fit,minmax(min(max(11rem,34%),100%),1fr))] gap-2";

export function PeriodComparison({
  current,
  previous,
}: {
  current: ComparedPeriod;
  previous: ComparedPeriod;
}) {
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
        "Nenhuma venda nem despesa nos dois períodos"
      }
    >
      <ul className="flex flex-col gap-1 text-sm">
        {[current, previous].map(({ range }, side) => (
          <li key={side} className="flex items-baseline gap-2">
            <Swatch color={SIDES[side].color} />
            <span>
              {SIDES[side].label}: {rangeText(range)}
            </span>
          </li>
        ))}
      </ul>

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
                  <Swatch color={SIDES[side].color} />
                  <span>
                    {SIDES[side].label}:{" "}
                    {/* O sinal de menos não fica sozinho no fim da linha. */}
                    <span className="inline-block">{formatBRL(cents)}</span>
                  </span>
                </p>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {reports.map(
        ({ operatingResultCents }, side) =>
          operatingResultCents < 0 && (
            <p key={side} className="font-semibold">
              Resultado negativo no período {SIDES[side].label.toLowerCase()}:
              faltaram {formatBRL(-operatingResultCents)} para cobrir as
              despesas.
            </p>
          ),
      )}
      <p className="text-sm text-muted-foreground">
        Resultado operacional estimado = receita de vendas + taxas de entrega −
        despesas.
      </p>

      <NumbersTable
        about="da comparação"
        caption={`Período atual, ${rangeText(current.range)}, comparado com o anterior, ${rangeText(previous.range)}`}
        columns={["Indicador", "Atual", "Anterior", "Diferença", "Variação"]}
        rows={indicators.map(({ name, values: [now, before] }) => [
          name,
          formatBRL(now),
          formatBRL(before),
          signedBRL(compare(now, before).differenceCents),
          changeText(now, before),
        ])}
      />
    </ChartCard>
  );
}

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
                className={`absolute inset-x-0 min-h-0.5 ${cents > 0 ? "rounded-t" : "rounded-b"} ${SIDES[side].color}`}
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
