import { describe, expect, test } from "vitest";
import { describeAnswer, type Refusal } from "./answer-text";

const lines = [
  { product: { id: "a", name: "X-Tacho" } },
  { product: { id: "a", name: "X-Tacho" } },
  { product: { id: "b", name: "Suco" } },
];
const describeIt = (answer: Refusal) =>
  describeAnswer(answer, { lines, acceptsPickup: true, seenCents: 3000 });
const refused = <R extends string>(reason: R) => ({
  result: "refused" as const,
  reason,
});

test("total novo mostra o antes e o depois", () => {
  expect(describeIt({ result: "total_changed", totalCents: 3500 })).toEqual({
    message:
      "O total mudou de R$\u00a030,00 para R$\u00a035,00. Confira e confirme.",
  });
});

describe("itens que mudaram", () => {
  const items = (productIds: string[]) =>
    describeIt({ ...refused("items"), productIds });

  test("diz o nome de cada um, uma vez, e leva ao carrinho", () => {
    expect(items(["a", "b"])).toEqual({
      message: "Mudou ou saiu do cardápio: X-Tacho e Suco. Confira o carrinho.",
      link: { href: "/carrinho", label: "Ver o carrinho" },
    });
  });

  test("sem o nome, o texto é geral", () => {
    expect(items(["z"]).message).toBe(
      "Um item do carrinho mudou ou saiu do cardápio. Confira o carrinho.",
    );
  });
});

test.each([
  ["not_served", "cep"],
  ["pickup", "receiving"],
  ["payment", "payment"],
  ["schedule", "scheduledFor"],
] as const)("%s marca o campo %s", (reason, field) => {
  expect(describeIt(refused(reason)).field).toBe(field);
});

test("troco errado diz o total certo, no campo", () => {
  expect(describeIt({ ...refused("change"), totalCents: 4200 })).toEqual({
    message: "O total é R$\u00a042,00. Confira o valor do troco.",
    field: "changeFor",
  });
});

test("abaixo do mínimo diz quanto falta e leva ao cardápio", () => {
  const answer = { ...refused("below_minimum"), missingCents: 500 };

  expect(describeIt(answer)).toEqual({
    message: "Faltam R$\u00a05,00 para o pedido mínimo.",
    link: { href: "/cardapio", label: "Ver o cardápio" },
  });
});

test("só quem ficou sem resposta recebe o telefone", () => {
  expect(describeIt({ result: "unavailable" }).offersPhone).toBe(true);
  expect(describeIt({ result: "limited" }).offersPhone).toBeUndefined();
});

test.each([
  { result: "limited" },
  { result: "invalid" },
  refused("closed"),
  refused("schedule"),
] as const)("%j tem texto", (answer) => {
  expect(describeIt(answer).message).not.toBe("");
});

test("horário recusado pede outro", () => {
  expect(describeIt(refused("schedule")).message).toBe(
    "Esse horário não está mais disponível. Escolha outro.",
  );
});

test("fechado para agora, podendo agendar, leva à escolha", () => {
  const context = { lines, acceptsPickup: true, seenCents: 3000 };

  expect(
    describeAnswer(refused("closed"), { ...context, canSchedule: true }),
  ).toEqual({
    message:
      "O restaurante não está recebendo pedidos para agora. Dá para escolher um horário.",
    field: "when",
  });
  expect(describeIt(refused("closed")).field).toBeUndefined();
});
