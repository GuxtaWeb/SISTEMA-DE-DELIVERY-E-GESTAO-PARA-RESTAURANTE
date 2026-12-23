import { itemTotalCents } from "@/lib/orders/payment";
import { nextStatus } from "@/lib/orders/status";
import type { OrderStatus, PublicOrder, PublicOrderItem } from "@/types/order";

/** Chave aleatória dos exemplos do manual do Pix: não é de ninguém. */
const PIX = {
  key: "123e4567-e12b-12d1-a456-426655440000",
  name: "Tacho (exemplo)",
  city: "São Paulo",
};

const STAMPS = {
  confirmed: "confirmedAt",
  preparing: "preparingAt",
  ready: "readyAt",
  out: "outAt",
  completed: "completedAt",
  cancelled: "cancelledAt",
} as const;

const ITEMS: PublicOrderItem[] = [
  {
    name: "Costela na brasa (exemplo)",
    quantity: 1,
    unitPriceCents: 6490,
    unitDiscountCents: 500,
    note: "Bem passada (exemplo)",
    options: [
      {
        groupName: "Adicionais",
        name: "Farofa",
        priceCents: 600,
        quantity: 2,
      },
    ],
  },
  {
    name: "Suco de caju (exemplo)",
    quantity: 2,
    unitPriceCents: 900,
    unitDiscountCents: 0,
    note: null,
    options: [],
  },
];

const LONG_ITEMS: PublicOrderItem[] = Array.from(
  { length: 20 },
  (_, index) => ({
    ...ITEMS[0],
    name: `Prato ${index + 1} com um nome enorme de verdade, Pneumoultramicroscopicossilicovulcanoconiose (exemplo)`,
    note: `${"Sem cebola, por favor. ".repeat(8)}${"a".repeat(60)} (exemplo)`,
  }),
);

const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

/** Leva o pedido até a etapa, marcando os horários do caminho. */
function reach(order: PublicOrder, status: OrderStatus): PublicOrder {
  let next = order;
  while (next.status !== status) {
    const step = advance(next);
    if (step === next) break;
    next = step;
  }
  return next;
}

export function advance(order: PublicOrder): PublicOrder {
  const to = nextStatus(order);
  if (!to || to === "pending" || to === "cancelled") return order;
  return { ...order, status: to, [STAMPS[to]]: new Date().toISOString() };
}

export const confirmPayment = (order: PublicOrder): PublicOrder => ({
  ...order,
  paymentStatus: "paid",
  pix: null,
});

function makeOrder(changes: Partial<PublicOrder> = {}): PublicOrder {
  const items = changes.items ?? ITEMS;
  const fulfillment = changes.fulfillment ?? "delivery";
  const deliveryFeeCents = fulfillment === "delivery" ? 700 : 0;
  const discountCents = items.reduce(
    (sum, item) => sum + item.unitDiscountCents * item.quantity,
    0,
  );
  const productsCents = items.reduce(
    (sum, item) => sum + itemTotalCents(item),
    0,
  );

  return {
    number: 142,
    status: "pending",
    fulfillment,
    createdAt: ago(20),
    confirmedAt: null,
    preparingAt: null,
    readyAt: null,
    outAt: null,
    completedAt: null,
    cancelledAt: null,
    scheduledFor: null,
    etaMinutes: 45,
    neighborhood: fulfillment === "delivery" ? "Bairro Fictício" : null,
    items,
    subtotalCents: productsCents + discountCents,
    discountCents,
    deliveryFeeCents,
    totalCents: productsCents + deliveryFeeCents,
    paymentMethod: "pix",
    paymentStatus: "pending",
    changeForCents: null,
    pix: PIX,
    ...changes,
  };
}

const paid = () => confirmPayment(makeOrder());
const at = (status: OrderStatus, changes?: Partial<PublicOrder>) =>
  reach(confirmPayment(makeOrder(changes)), status);
const cancelled = (order: PublicOrder): PublicOrder => ({
  ...order,
  status: "cancelled",
  cancelledAt: new Date().toISOString(),
  pix: null,
});

export const CASES = {
  entrega: { label: "Entrega", make: () => makeOrder() },
  retirada: {
    label: "Retirada",
    make: () => makeOrder({ fulfillment: "pickup" }),
  },
  confirmado: { label: "Confirmado", make: () => at("confirmed") },
  preparo: { label: "Em preparo", make: () => at("preparing") },
  pronto: {
    label: "Pronto para retirada",
    make: () => at("ready", { fulfillment: "pickup" }),
  },
  saiu: { label: "Saiu para entrega", make: () => at("out") },
  concluido: { label: "Concluído", make: () => at("completed") },
  cancelado: {
    label: "Cancelado, sem pagamento",
    make: () => cancelled(reach(makeOrder(), "preparing")),
  },
  "cancelado-pago": {
    label: "Cancelado, já pago",
    make: () => cancelled(at("preparing")),
  },
  "pix-pendente": {
    label: "Pix pendente, já confirmado",
    make: () => reach(makeOrder(), "confirmed"),
  },
  "pix-pago": { label: "Pix pago", make: paid },
  "pix-sem-chave": {
    label: "Pix sem chave",
    make: () => makeOrder({ pix: null }),
  },
  dinheiro: {
    label: "Dinheiro com troco",
    make: () =>
      makeOrder({ paymentMethod: "cash", changeForCents: 10000, pix: null }),
  },
  cartao: {
    label: "Cartão",
    make: () => makeOrder({ paymentMethod: "card", pix: null }),
  },
  agendado: {
    label: "Agendado",
    make: () => makeOrder({ scheduledFor: ago(-26 * 60) }),
  },
  longo: {
    label: "Pedido longo",
    make: () => makeOrder({ items: LONG_ITEMS }),
  },
  "sem-previsao": {
    label: "Sem previsão",
    make: () => makeOrder({ etaMinutes: null }),
  },
} satisfies Record<string, { label: string; make: () => PublicOrder }>;

export type CaseKey = keyof typeof CASES;
