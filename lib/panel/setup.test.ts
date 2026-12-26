import { expect, test } from "vitest";
import type { DeliveryZone, Operation } from "@/types/restaurant";
import {
  describeMissing,
  describeSetup,
  listSetup,
  type StoreSetup,
} from "./setup";

const zone: DeliveryZone = {
  id: "z1",
  name: "Centro",
  neighborhoods: ["Centro"],
  cepRanges: [],
  feeCents: null,
  minOrderCents: null,
  etaMinutes: null,
  isActive: true,
};
const city = [{ from: "12345000", to: "12345999" }];
const area = {
  cityCepRanges: city,
  zones: [zone],
  defaultFeeCents: 0,
  defaultMinOrderCents: 0,
};
const ready: StoreSetup = {
  name: "Cantina",
  phone: "1133334444",
  address: "Rua das Flores, 10",
  categories: "visible",
  products: "visible",
  hasHours: true,
  acceptsPickup: true,
  area,
  payments: ["cash"],
};

const missing = (changes: Partial<StoreSetup>) =>
  listSetup({ ...ready, ...changes }).flatMap(({ id, missing }) =>
    missing ? { id, href: missing.href, what: missing.what } : [],
  );

test("tudo pronto: cinco passos em ordem e nada falta", () => {
  const steps = listSetup(ready);

  expect(steps.map(({ id }) => id)).toEqual([
    "restaurant",
    "menu",
    "hours",
    "delivery",
    "payment",
  ]);
  expect(steps.every(({ missing }) => missing === null)).toBe(true);
  expect(describeMissing(steps)).toBeNull();
});

test.each<[string, Partial<StoreSetup>, string, string]>([
  ["sem nome", { name: null }, "/admin/configuracoes", "o nome do restaurante"],
  ["nome só com espaços", { name: "  " }, "/admin/configuracoes", "o nome do restaurante"],
  ["sem telefone", { phone: null }, "/admin/configuracoes", "o telefone"],
  ["sem os dois", { name: "", phone: " " }, "/admin/configuracoes", "o nome e o telefone"],
  ["sem categoria", { categories: "none", products: "none" }, "/admin/categorias/nova", "uma categoria e um produto"],
  ["categoria escondida", { categories: "hidden", products: "hidden" }, "/admin/categorias", "uma categoria que apareça no cardápio"],
  ["sem produto", { products: "none" }, "/admin/produtos/novo", "um produto"],
  ["produto escondido", { products: "hidden" }, "/admin/produtos", "um produto que apareça no cardápio"],
  ["sem horário", { hasHours: false }, "/admin/configuracoes/horarios", "os horários de funcionamento"],
  ["sem pagamento", { payments: [] }, "/admin/configuracoes/pagamento", "uma forma de pagamento"],
])("%s: só esse passo falta", (_, changes, href, what) => {
  expect(missing(changes)).toEqual([{ id: expect.any(String), href, what }]);
});

test("categoria escondida: a mesma frase com ou sem produto", () => {
  const text = (products: "none" | "hidden") =>
    listSetup({ ...ready, categories: "hidden", products }).find(
      ({ id }) => id === "menu",
    )!.missing!.text;

  expect(text("none")).toBe(text("hidden"));
  expect(text("none")).not.toContain("produto");
});

const delivery = (changes: Partial<typeof area>) =>
  missing({ acceptsPickup: false, area: { ...area, ...changes } });

test("sem retirada, a entrega precisa atender alguém", () => {
  expect(delivery({})).toEqual([]);
  expect(
    delivery({ cityCepRanges: [], zones: [{ ...zone, cepRanges: city }] }),
  ).toEqual([]);

  expect(delivery({ zones: [] })).toMatchObject([
    { id: "delivery", what: "a entrega ou a retirada" },
  ]);
  expect(delivery({ zones: [{ ...zone, isActive: false }] })).toHaveLength(1);
  expect(delivery({ zones: [{ ...zone, neighborhoods: [] }] })).toHaveLength(1);
});

test("só com retirada, o cliente precisa saber aonde ir", () => {
  const pickupOnly = { area: { ...area, zones: [] } };
  const address = {
    id: "delivery",
    href: "/admin/configuracoes",
    what: "o endereço",
  };

  expect(missing(pickupOnly)).toEqual([]);
  expect(missing({ ...pickupOnly, address: null })).toEqual([address]);
  expect(missing({ ...pickupOnly, address: "  " })).toEqual([address]);
  // Região que não atende ninguém é o mesmo que não ter entrega.
  expect(
    missing({ address: null, area: { ...area, cityCepRanges: [] } }),
  ).toEqual([address]);
});

test("com entrega, o endereço não faz falta", () => {
  expect(missing({ address: null })).toEqual([]);
  expect(missing({ address: null, acceptsPickup: false })).toEqual([]);
});

test("região só com bairros, sem os CEPs da cidade, não conta", () => {
  expect(delivery({ cityCepRanges: [] })).toEqual([
    {
      id: "delivery",
      href: "/admin/configuracoes/entrega",
      what: "os CEPs da cidade",
    },
  ]);
});

test("a recusa diz tudo o que falta, na ordem dos passos", () => {
  expect(
    describeMissing(
      listSetup({ ...ready, phone: null, products: "none", hasHours: false }),
    ),
  ).toBe(
    "A loja ainda não pode abrir. Falta cadastrar: o telefone; um produto; os horários de funcionamento.",
  );
});

test("a lista nunca diz que está fechada uma loja que já abriu", () => {
  const operation: Operation = {
    mode: "schedule",
    shifts: [{ weekday: 1, opensAt: "18:00", closesAt: "23:00" }],
    timeZone: "America/Sao_Paulo",
    scheduleDays: null,
  };
  // Segunda, 20h e 10h em São Paulo.
  const open = new Date("2026-12-21T23:00:00Z");
  const before = new Date("2026-12-21T13:00:00Z");

  expect(describeSetup(operation, open)).toContain("já aparece aberta");
  expect(describeSetup({ ...operation, mode: "open" }, before)).toContain(
    "já aparece aberta",
  );
  expect(describeSetup(operation, before)).toContain("abre sozinha");
  expect(describeSetup({ ...operation, shifts: [] }, before)).toContain(
    "só pode abrir quando",
  );
  expect(describeSetup({ ...operation, mode: "closed" }, open)).toContain(
    "está fechada. Ela só",
  );
});
