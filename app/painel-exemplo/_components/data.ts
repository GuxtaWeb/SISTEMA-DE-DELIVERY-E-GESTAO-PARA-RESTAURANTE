import type {
  AdminOrder,
  AdminOrderItem,
  AdminOrderOption,
  OrderStatus,
} from "@/types/order";

const option = (
  id: string,
  kind: AdminOrderOption["kind"],
  name: string,
  priceCents = 0,
  quantity = 1,
): AdminOrderOption => ({
  id,
  groupName:
    kind === "size" ? "Tamanho" : kind === "extra" ? "Adicionais" : "Sem",
  kind,
  name,
  priceCents,
  quantity,
});

const item = (
  id: string,
  name: string,
  unitPriceCents: number,
  quantity = 1,
  extra: Partial<AdminOrderItem> = {},
): AdminOrderItem => ({
  id,
  name,
  unitPriceCents,
  unitDiscountCents: 0,
  quantity,
  note: null,
  options: [],
  ...extra,
});

const address = {
  cep: "01001000",
  street: "Rua das Panelas (exemplo)",
  number: "120",
  neighborhood: "Bairro Fictício",
  complement: "ap. 32",
  reference: "portão verde",
};

const STEPS: OrderStatus[] = [
  "confirmed",
  "preparing",
  "ready",
  "out",
  "completed",
];

type Draft = Partial<AdminOrder> & { minutesAgo?: number };

/** Monta um pedido coerente: totais pelos itens e horários das etapas. */
export function makeOrder(
  number: number,
  { minutesAgo = 5, ...draft }: Draft = {},
): AdminOrder {
  const fulfillment = draft.fulfillment ?? "delivery";
  const status = draft.status ?? "pending";
  const items = draft.items ?? [item("i1", "Costela na brasa", 6490)];
  const createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString();

  const subtotalCents = items.reduce(
    (sum, { unitPriceCents, options, quantity }) =>
      sum +
      (unitPriceCents +
        options.reduce((s, o) => s + o.priceCents * o.quantity, 0)) *
        quantity,
    0,
  );
  const discountCents = items.reduce(
    (sum, { unitDiscountCents, quantity }) =>
      sum + unitDiscountCents * quantity,
    0,
  );
  const deliveryFeeCents = fulfillment === "delivery" ? 700 : 0;

  // Cancelado parou no preparo; os demais passaram por tudo até onde estão.
  const reached = STEPS.indexOf(status === "cancelled" ? "preparing" : status);
  const passed = (step: OrderStatus) => {
    if (step === "ready" && fulfillment === "delivery") return null;
    if (step === "out" && fulfillment === "pickup") return null;
    return STEPS.indexOf(step) <= reached ? createdAt : null;
  };

  return {
    id: `exemplo-${number}`,
    number,
    customerName: "Mariana (exemplo)",
    customerPhone: "11912345678",
    address: fulfillment === "delivery" ? address : null,
    deliveryZoneName: fulfillment === "delivery" ? "Centro (exemplo)" : null,
    paymentMethod: "pix",
    paymentStatus: "pending",
    changeForCents: null,
    ...draft,
    status,
    fulfillment,
    items,
    subtotalCents,
    discountCents,
    deliveryFeeCents,
    totalCents: subtotalCents - discountCents + deliveryFeeCents,
    createdAt,
    scheduledFor: null,
    confirmedAt: passed("confirmed"),
    preparingAt: passed("preparing"),
    readyAt: passed("ready"),
    outAt: passed("out"),
    completedAt: passed("completed"),
    cancelledAt: status === "cancelled" ? createdAt : null,
  };
}

const longName =
  "Maximilianaaugustadasilvaesouzacavalcantedealbuquerque".padEnd(71, "a");

export function sampleOrders(): AdminOrder[] {
  return [
    makeOrder(142, {
      minutesAgo: 12,
      paymentMethod: "cash",
      changeForCents: 20000,
      items: [
        item("a", "Costela na brasa", 6490, 2, {
          unitDiscountCents: 500,
          note: "Bem passada, sem pimenta nenhuma, alergia! <b>teste</b>",
          options: [
            option("s", "size", "Grande", 1200),
            option("x", "extra", "Bacon", 400, 2),
            option("r", "removal", "Sem cebola roxa"),
          ],
        }),
        item("b", "Suco de laranja 500 ml", 1200),
      ],
    }),
    makeOrder(143, {
      minutesAgo: 3,
      fulfillment: "pickup",
      customerName: "Joaquim (exemplo)",
      customerPhone: "1132345678",
      paymentStatus: "paid",
      items: [item("c", "Feijoada completa", 4890)],
    }),
    makeOrder(139, {
      minutesAgo: 26,
      status: "confirmed",
      customerName: `${longName} (exemplo)`.slice(0, 80),
      paymentMethod: "card",
      address: {
        ...address,
        street:
          "Avenida Doutor Fictício de Nome Muito Comprido da Silva Sauro e Oliveira (exemplo)"
            .padEnd(120, "o")
            .slice(0, 120),
      },
      items: Array.from({ length: 20 }, (_, index) =>
        item(`l${index}`, `Espetinho número ${index + 1}`, 900, 1, {
          note: index === 0 ? "x".repeat(140) : null,
        }),
      ),
    }),
    makeOrder(137, {
      minutesAgo: 41,
      status: "preparing",
      customerName: "Beatriz (exemplo)",
    }),
    makeOrder(136, {
      minutesAgo: 48,
      status: "ready",
      fulfillment: "pickup",
      customerName: "Caio (exemplo)",
    }),
    makeOrder(134, {
      minutesAgo: 65,
      status: "out",
      customerName: "Duda (exemplo)",
      paymentStatus: "paid",
    }),
    makeOrder(131, {
      minutesAgo: 1600,
      status: "completed",
      customerName: "Eli (exemplo)",
      paymentStatus: "paid",
    }),
    makeOrder(133, {
      minutesAgo: 90,
      status: "cancelled",
      customerName: "Fran (exemplo)",
    }),
    // Dados pessoais apagados a pedido do cliente.
    makeOrder(130, {
      minutesAgo: 1700,
      status: "completed",
      customerName: null,
      customerPhone: null,
      address: null,
      paymentStatus: "paid",
    }),
  ];
}
