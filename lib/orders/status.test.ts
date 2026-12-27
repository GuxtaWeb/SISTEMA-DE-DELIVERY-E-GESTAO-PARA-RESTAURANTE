import { describe, expect, test } from "vitest";
import { orderWith } from "./fixtures";
import {
  actionText,
  backText,
  canCancel,
  isRefund,
  needsPixWarning,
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

test("com os dados do cliente apagados, não volta nem reabre", () => {
  const erased = { customerName: null, customerPhone: null };

  expect(previousStatus(orderWith({ ...erased, status: "completed" }))).toBeNull();
  expect(previousStatus(orderWith({ ...erased, status: "cancelled" }))).toBeNull();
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
  expect(
    previousStatus(orderWith({ ...cancelled, outAt: at, completedAt: at })),
  ).toBe("completed");
});

test("só não se cancela o já cancelado", () => {
  expect(canCancel("pending")).toBe(true);
  expect(canCancel("out")).toBe(true);
  expect(canCancel("completed")).toBe(true);
  expect(canCancel("cancelled")).toBe(false);
});

test("reembolso é cancelar o concluído que já foi pago", () => {
  const refund = (changes: Parameters<typeof orderWith>[0]) =>
    isRefund(orderWith(changes));

  expect(refund({ status: "completed", paymentStatus: "paid" })).toBe(true);
  expect(refund({ status: "completed" })).toBe(false);
  expect(refund({ status: "out", paymentStatus: "paid" })).toBe(false);
});

describe("aviso do Pix sem confirmação", () => {
  test("em todo avanço do preparo em diante", () => {
    const warns = (changes: Parameters<typeof orderWith>[0]) => {
      const order = orderWith(changes);
      return needsPixWarning(order, nextStatus(order)!);
    };

    expect(warns({ status: "pending" })).toBe(false);
    for (const status of ["confirmed", "preparing", "out"] as const) {
      expect(warns({ status })).toBe(true);
    }
    for (const status of ["confirmed", "preparing", "ready"] as const) {
      expect(warns({ status, fulfillment: "pickup" })).toBe(true);
    }
  });

  test("nem pago, nem dinheiro, nem cartão", () => {
    for (const changes of [
      { paymentStatus: "paid" },
      { paymentMethod: "cash" },
      { paymentMethod: "card" },
    ] as const) {
      const order = orderWith({ status: "confirmed", ...changes });
      expect(needsPixWarning(order, "preparing")).toBe(false);
    }
  });

  test("nem ao voltar, cancelar ou reabrir", () => {
    const at = "2026-12-23T23:00:00Z";
    for (const status of ["completed", "out", "preparing"] as const) {
      const order = orderWith({ status });
      expect(needsPixWarning(order, previousStatus(order)!)).toBe(false);
      expect(needsPixWarning(order, "cancelled")).toBe(false);
    }
    const cancelled = orderWith({ status: "cancelled", preparingAt: at });
    expect(previousStatus(cancelled)).toBe("preparing");
    expect(needsPixWarning(cancelled, "preparing")).toBe(false);
  });
});

test("textos de situação, ação e volta", () => {
  expect(statusText("pending")).toBe("Aguardando confirmação");
  expect(statusText("ready")).toBe("Pronto para retirada");
  expect(actionText("confirmed")).toBe("Confirmar pedido");
  expect(actionText("preparing")).toBe("Começar o preparo");
  expect(actionText("completed")).toBe("Concluir pedido");
  expect(backText("pending")).toBe("Voltar para Aguardando confirmação");
});
