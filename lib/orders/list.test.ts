import { expect, test } from "vitest";
import { orderWith } from "./fixtures";
import { countPending, groupOrders } from "./list";

const order = (
  id: string,
  status: "pending" | "out" | "completed",
  minute: number,
) =>
  orderWith({
    id,
    status,
    createdAt: `2026-12-23T22:${minute}:00Z`,
  });

const orders = [
  order("b", "pending", 20),
  order("c", "out", 15),
  order("a", "pending", 10),
  order("d", "completed", 11),
  order("e", "completed", 30),
];
const ids = (groups: ReturnType<typeof groupOrders>) =>
  groups.map(({ status, orders }) => [status, orders.map(({ id }) => id)]);

test("em andamento: na ordem do fluxo, do mais antigo ao mais novo", () => {
  expect(ids(groupOrders(orders, "open"))).toEqual([
    ["pending", ["a", "b"]],
    ["out", ["c"]],
  ]);
});

test("encerrados: do mais novo ao mais antigo, sem grupo vazio", () => {
  expect(ids(groupOrders(orders, "closed"))).toEqual([
    ["completed", ["e", "d"]],
  ]);
});

test("conta os que aguardam", () => {
  expect(countPending(orders)).toBe(2);
});

test("em andamento, o marcado espera a partir da hora dele", () => {
  const scheduledFor = "2026-12-23T22:15:00Z";
  const later = { ...order("f", "pending", 5), scheduledFor };

  expect(ids(groupOrders([later, ...orders], "open"))[0]).toEqual([
    "pending",
    ["a", "f", "b"],
  ]);
});
