import { expect, test } from "vitest";
import { describeRefusal } from "./quote-text";

const store = { acceptsPickup: true, hasNeighborhood: true };

test("CEP incompleto pede para conferir", () => {
  expect(describeRefusal("invalid_cep", store)).toBe(
    "Confira o CEP: são 8 números.",
  );
});

test("fora da área, oferece a retirada só se a loja tiver", () => {
  expect(describeRefusal("outside_city", store)).toBe(
    "Ainda não entregamos nesse endereço. Quer retirar no balcão?",
  );
  expect(
    describeRefusal("outside_city", { ...store, acceptsPickup: false }),
  ).toBe("Ainda não entregamos nesse endereço.");
});

test("sem o bairro, não diz que não entrega: ainda falta saber", () => {
  expect(
    describeRefusal("not_served", { ...store, hasNeighborhood: false }),
  ).toBe("Nesse CEP a taxa depende do bairro. Ela aparece com o endereço.");
  expect(describeRefusal("not_served", store)).toBe(
    describeRefusal("outside_city", store),
  );
});
