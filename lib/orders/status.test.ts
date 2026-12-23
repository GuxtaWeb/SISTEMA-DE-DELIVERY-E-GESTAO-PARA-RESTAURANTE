import { expect, test } from "vitest";
import { orderWith } from "./fixtures";
import {
  actionText,
  backText,
  canCancel,
  nextStatus,
  previousStatus,
  statusText,
} from "./status";

test("o fluxo depende de entrega ou retirada", () => {
  const next = (status: Parameters<typeof statusText>[0]) =>
    nextStatus(orderWith({ status }));

  expect(next("pending")).toBe("confirmed");
  expect(next("confirmed")).toBe("preparing");
  expect(next("preparing")).toBe("out");
  expect(
    nextStatus(orderWith({ status: "preparing", fulfillment: "pickup" })),
  ).toBe("ready");
  expect(
    nextStatus(orderWith({ status: "ready", fulfillment: "pickup" })),
  ).toBe("completed");
  expect(next("out")).toBe("completed");
  expect(next("completed")).toBeNull();
  expect(next("cancelled")).toBeNull();
});

test("voltar é a etapa anterior, e não há antes de aguardar", () => {
  const back = (changes: Parameters<typeof orderWith>[0]) =>
    previousStatus(orderWith(changes));

  expect(back({ status: "pending" })).toBeNull();
  expect(back({ status: "confirmed" })).toBe("pending");
  expect(back({ status: "preparing" })).toBe("confirmed");
  expect(back({ status: "out" })).toBe("preparing");
  expect(back({ status: "completed" })).toBe("out");
  expect(back({ status: "completed", fulfillment: "pickup" })).toBe("ready");
});

test("cancelado volta à última etapa com horário", () => {
  const at = "2026-12-23T23:00:00Z";
  const cancelled = { status: "cancelled", cancelledAt: at } as const;

  expect(previousStatus(orderWith(cancelled))).toBe("pending");
  expect(
    previousStatus(
      orderWith({ ...cancelled, confirmedAt: at, preparingAt: at }),
    ),
  ).toBe("preparing");
  expect(
    previousStatus(orderWith({ ...cancelled, confirmedAt: at, outAt: at })),
  ).toBe("out");
});

test("só não se cancela o concluído e o já cancelado", () => {
  expect(canCancel("pending")).toBe(true);
  expect(canCancel("out")).toBe(true);
  expect(canCancel("completed")).toBe(false);
  expect(canCancel("cancelled")).toBe(false);
});

test("textos de situação, ação e volta", () => {
  expect(statusText("pending")).toBe("Aguardando confirmação");
  expect(statusText("ready")).toBe("Pronto para retirada");
  expect(actionText("confirmed")).toBe("Confirmar pedido");
  expect(actionText("preparing")).toBe("Começar o preparo");
  expect(actionText("completed")).toBe("Concluir pedido");
  expect(backText("pending")).toBe("Voltar para Aguardando confirmação");
});
