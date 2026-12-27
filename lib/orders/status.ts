import type { AdminOrder, OrderStatus } from "@/types/order";

/** A página do cliente usa os mesmos: nada aqui é só do painel. */
const STATUS: Record<OrderStatus, string> = {
  pending: "Aguardando confirmação",
  confirmed: "Confirmado",
  preparing: "Em preparação",
  ready: "Pronto para retirada",
  out: "Saiu para entrega",
  completed: "Concluído",
  cancelled: "Cancelado",
};

const ACTION: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirmar pedido",
  preparing: "Começar o preparo",
  ready: "Pronto para retirada",
  out: "Saiu para entrega",
  completed: "Concluir pedido",
};

export const statusText = (status: OrderStatus) => STATUS[status];

/** O que o botão que leva a `to` diz. */
export const actionText = (to: OrderStatus) => ACTION[to] ?? STATUS[to];

export const backText = (to: OrderStatus) => `Voltar para ${STATUS[to]}`;

/** As etapas na ordem, conforme o tipo do pedido. */
export function orderSteps({
  fulfillment,
}: Pick<AdminOrder, "fulfillment">): OrderStatus[] {
  const handover = fulfillment === "delivery" ? "out" : "ready";
  return ["pending", "confirmed", "preparing", handover, "completed"];
}

export function nextStatus(
  order: Pick<AdminOrder, "status" | "fulfillment">,
): OrderStatus | null {
  if (order.status === "cancelled") return null;
  const steps = orderSteps(order);
  return steps[steps.indexOf(order.status) + 1] ?? null;
}

/**
 * Se levar o pedido a `to` pede o aviso do Pix: é avanço, do preparo em diante,
 * e o recebimento não foi confirmado. Só avisa: nunca impede.
 */
export function needsPixWarning(order: AdminOrder, to: OrderStatus): boolean {
  if (order.paymentMethod !== "pix" || order.paymentStatus !== "pending") {
    return false;
  }
  // Reabrir o cancelado é voltar: ele não está em nenhuma etapa.
  if (order.status === "cancelled") return false;
  const steps = orderSteps(order);
  const target = steps.indexOf(to);
  return (
    target >= steps.indexOf("preparing") && target > steps.indexOf(order.status)
  );
}

export function previousStatus(order: AdminOrder): OrderStatus | null {
  // Sem nome nem endereço, não volta à cozinha: o banco também recusa.
  if (order.customerName === null) return null;
  if (order.status === "cancelled") return lastStep(order);
  const steps = orderSteps(order);
  return steps[steps.indexOf(order.status) - 1] ?? null;
}

/** A última etapa com horário gravado. Sem nenhum, o pedido só aguardava. */
function lastStep(order: AdminOrder): OrderStatus {
  if (order.completedAt) return "completed";
  if (order.outAt) return "out";
  if (order.readyAt) return "ready";
  if (order.preparingAt) return "preparing";
  return order.confirmedAt ? "confirmed" : "pending";
}

/** O concluído também: é assim que o reembolso sai das vendas. */
export const canCancel = (status: OrderStatus) => status !== "cancelled";

/** Já pago e entregue: cancelar é reembolsar. */
export const isRefund = ({
  status,
  paymentStatus,
}: Pick<AdminOrder, "status" | "paymentStatus">) =>
  status === "completed" && paymentStatus === "paid";
