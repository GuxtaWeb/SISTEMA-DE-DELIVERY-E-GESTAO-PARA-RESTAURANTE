import { expect, test } from "vitest";
import { demoRestaurant } from "@/services/demo/restaurant";
import { leadMinutes, slotGoneText } from "./schedule";

test("na retirada, é o tempo de preparo", () => {
  expect(leadMinutes(demoRestaurant, "pickup", null)).toBe(25);
  expect(
    leadMinutes({ ...demoRestaurant, pickupMinutes: null }, "pickup", null),
  ).toBe(0);
});

test("na entrega, é o tempo da região atendida", () => {
  expect(leadMinutes(demoRestaurant, "delivery", { etaMinutes: 35 })).toBe(35);
  expect(leadMinutes(demoRestaurant, "delivery", { etaMinutes: null })).toBe(0);
});

test("sem saber a região, vale a mais demorada das ativas", () => {
  expect(leadMinutes(demoRestaurant, "delivery", null)).toBe(60);

  const { delivery } = demoRestaurant;
  const zones = delivery.zones.map((zone) => ({
    ...zone,
    isActive: zone.id !== "chacaras",
  }));
  const fewer = { ...demoRestaurant, delivery: { ...delivery, zones } };
  expect(leadMinutes(fewer, "delivery", null)).toBe(45);
});

test("só manda escolher outro horário quando há outro", () => {
  expect(slotGoneText({ isOffered: true, isOpen: true })).toBe(
    "Esse horário não está mais disponível. Escolha outro.",
  );
  expect(slotGoneText({ isOffered: false, isOpen: true })).toBe(
    "Esse horário não está mais disponível, e não há outro para marcar. Para pedir para agora, finalize de novo.",
  );
  expect(slotGoneText({ isOffered: false, isOpen: false })).toBe(
    "Esse horário não está mais disponível, e não há outro para marcar. O carrinho fica guardado.",
  );
});
