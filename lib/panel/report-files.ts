import {
  compare,
  financeReport,
  type DayRange,
  type FinanceSums,
} from "@/lib/calculations/finance";
import { METHOD, paymentLabel } from "@/lib/orders/payment";
import type { CsvCell } from "@/lib/utils/csv";
import type { Expense, SoldOrder } from "@/types/finance";
import type { OrderFulfillment, PaymentStatus } from "@/types/order";
import { dayText, EXPENSE_CATEGORY } from "./finance-text";
import type { ReportFile } from "./reports";

/* As linhas dos três arquivos: o contrato está em docs/fase-6.md. */

export const FULFILLMENT: Record<OrderFulfillment, string> = {
  delivery: "Entrega",
  pickup: "Retirada",
};

/** "Pago" ou "A receber", com a maiúscula de quem começa uma célula. */
export function paidText(status: PaymentStatus): string {
  const label = paymentLabel(status);
  return label[0].toUpperCase() + label.slice(1);
}

const formats = new Map<string, Intl.DateTimeFormat>();

/** "24/12/2026 18:30", no fuso do restaurante. */
export function dateTimeText(iso: string, timeZone: string): string {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("pt-BR", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      // Sem isto, a meia-noite poderia sair como 24:00.
      hourCycle: "h23",
    });
    formats.set(timeZone, format);
  }
  return format.format(Date.parse(iso)).replace(",", "");
}

export const SALES_HEADER = [
  "Pedido",
  "Concluído em",
  "Recebimento",
  "Forma de pagamento",
  "Situação do pagamento",
  "Faturamento bruto",
  "Descontos",
  "Receita de vendas",
  "Taxa de entrega",
  "Total",
];

export const saleRow = (sale: SoldOrder, timeZone: string): CsvCell[] => [
  sale.number,
  dateTimeText(sale.completedAt, timeZone),
  FULFILLMENT[sale.fulfillment],
  METHOD[sale.paymentMethod],
  paidText(sale.paymentStatus),
  { cents: sale.grossCents },
  { cents: sale.discountCents },
  { cents: sale.grossCents - sale.discountCents },
  { cents: sale.deliveryFeeCents },
  { cents: sale.totalCents },
];

export const EXPENSES_HEADER = [
  "Data",
  "Nome",
  "Categoria",
  "Valor",
  "Descrição",
];

export const expenseRow = (expense: Expense): CsvCell[] => [
  dayText(expense.spentOn),
  expense.name,
  EXPENSE_CATEGORY[expense.category],
  { cents: expense.amountCents },
  expense.description,
];

/** Os mesmos indicadores da comparação na tela, na mesma ordem. */
export function summaryRows(
  current: FinanceSums,
  previous: FinanceSums,
): CsvCell[][] {
  const [now, before] = [financeReport(current), financeReport(previous)];

  const row = (
    name: string,
    a: number | null,
    b: number | null,
    cell: (value: number) => CsvCell,
  ): CsvCell[] => {
    // Falta venda de um lado: a diferença fica vazia, e não zero.
    const change = a !== null && b !== null ? compare(a, b) : null;
    return [
      name,
      a === null ? null : cell(a),
      b === null ? null : cell(b),
      change && cell(change.differenceCents),
      change && change.percent,
    ];
  };
  const money = (name: string, a: number | null, b: number | null) =>
    row(name, a, b, (cents) => ({ cents }));
  const count = (name: string, a: number, b: number) =>
    row(name, a, b, (value) => value);

  return [
    ["Indicador", "Período", "Período anterior", "Diferença", "Variação (%)"],
    money("Faturamento bruto", now.grossCents, before.grossCents),
    money("Descontos", now.discountCents, before.discountCents),
    money("Receita de vendas", now.salesCents, before.salesCents),
    money("Taxas de entrega", now.deliveryFeeCents, before.deliveryFeeCents),
    money("Despesas", now.expenseCents, before.expenseCents),
    money(
      "Resultado operacional estimado",
      now.operatingResultCents,
      before.operatingResultCents,
    ),
    count("Vendas concluídas", now.completedOrders, before.completedOrders),
    count("Pedidos cancelados", now.cancelledOrders, before.cancelledOrders),
    money("Ticket médio", now.averageTicketCents, before.averageTicketCents),
  ];
}

export const reportFileName = (file: ReportFile, { from, to }: DayRange) =>
  `${file}-${from}-a-${to}.csv`;
