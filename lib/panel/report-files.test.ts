import { expect, test } from "vitest";
import type { FinanceSums } from "@/lib/calculations/finance";
import { csvLine } from "@/lib/utils/csv";
import type { SoldOrder } from "@/types/finance";
import {
  dateTimeText,
  EXPENSES_HEADER,
  expenseRow,
  SALES_HEADER,
  saleRow,
  summaryRows,
} from "./report-files";

const sale: SoldOrder = {
  id: "o1",
  number: 1042,
  completedAt: "2026-12-24T21:30:15.123456+00:00",
  fulfillment: "delivery",
  paymentMethod: "cash",
  paymentStatus: "pending",
  grossCents: 7000,
  discountCents: 1000,
  deliveryFeeCents: 800,
  totalCents: 6800,
};

test("a hora é a do restaurante, também na virada da meia-noite", () => {
  const at = (iso: string) => dateTimeText(iso, "America/Sao_Paulo");
  expect(at("2026-12-25T02:59:59.999999+00:00")).toBe("24/12/2026 23:59");
  expect(at("2026-12-25T03:00:00+00:00")).toBe("25/12/2026 00:00");
  expect(at("2027-01-01T02:59:00+00:00")).toBe("31/12/2026 23:59");
  expect(dateTimeText("2026-12-25T03:30:00Z", "America/Manaus")).toBe(
    "24/12/2026 23:30",
  );
});

test("a venda sai nas colunas do contrato", () => {
  expect(csvLine(SALES_HEADER)).toBe(
    "Pedido;Concluído em;Recebimento;Forma de pagamento;Situação do pagamento;Faturamento bruto;Descontos;Receita de vendas;Taxa de entrega;Total\r\n",
  );
  expect(csvLine(saleRow(sale, "America/Sao_Paulo"))).toBe(
    "1042;24/12/2026 18:30;Entrega;Dinheiro;A receber;70,00;10,00;60,00;8,00;68,00\r\n",
  );
  expect(
    csvLine(
      saleRow(
        { ...sale, fulfillment: "pickup", paymentMethod: "pix", paymentStatus: "paid" },
        "America/Sao_Paulo",
      ),
    ),
  ).toContain(";Retirada;Pix;Pago;");
});

test("a despesa sai nas colunas do contrato, e fórmula vira texto", () => {
  const expense = {
    id: "e1",
    name: "=1+1",
    category: "staff" as const,
    amountCents: 123_456,
    spentOn: "2026-12-24",
    description: null,
  };
  expect(csvLine(EXPENSES_HEADER)).toBe("Data;Nome;Categoria;Valor;Descrição\r\n");
  expect(csvLine(expenseRow(expense))).toBe("24/12/2026;'=1+1;Funcionários;1234,56;\r\n");
  expect(csvLine(expenseRow({ ...expense, name: "Luz", description: 'a;"b"' }))).toBe(
    '24/12/2026;Luz;Funcionários;1234,56;"a;""b"""\r\n',
  );
});

const sums = (values: Partial<FinanceSums>): FinanceSums => ({
  completedOrders: 0,
  cancelledOrders: 0,
  grossCents: 0,
  discountCents: 0,
  deliveryFeeCents: 0,
  expenseCents: 0,
  ...values,
});

test("o resumo compara os dois períodos", () => {
  const current = sums({
    completedOrders: 2,
    cancelledOrders: 1,
    grossCents: 7000,
    discountCents: 1000,
    deliveryFeeCents: 800,
    expenseCents: 2000,
  });
  const previous = sums({
    completedOrders: 1,
    grossCents: 8000,
    expenseCents: 9000,
  });

  expect(summaryRows(current, previous).map(csvLine).join("")).toBe(
    [
      "Indicador;Período;Período anterior;Diferença;Variação (%)",
      "Faturamento bruto;70,00;80,00;-10,00;-12,5",
      "Descontos;10,00;0,00;10,00;",
      "Receita de vendas;60,00;80,00;-20,00;-25",
      "Taxas de entrega;8,00;0,00;8,00;",
      "Despesas;20,00;90,00;-70,00;-77,8",
      // Antes era negativo: não há porcentagem.
      "Resultado operacional estimado;48,00;-10,00;58,00;",
      "Vendas concluídas;2;1;1;100",
      "Pedidos cancelados;1;0;1;",
      "Ticket médio;30,00;80,00;-50,00;-62,5",
      "",
    ].join("\r\n"),
  );
});

test("sem venda, o ticket médio fica vazio, e não zero", () => {
  expect(summaryRows(sums({}), sums({})).at(-1)).toEqual([
    "Ticket médio",
    null,
    null,
    null,
    null,
  ]);
});
