import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CheckoutForm } from "@/types/checkout";
import type { DeliveryArea, Operation } from "@/types/restaurant";
import { checkoutSchema, emptyCheckout, type CheckoutRules } from "./checkout";

const delivery: DeliveryArea = {
  cityCepRanges: [{ from: "12345000", to: "12345999" }],
  defaultFeeCents: 800,
  defaultMinOrderCents: 0,
  zones: [
    {
      id: "centro",
      name: "Centro",
      neighborhoods: ["Vila Nova"],
      cepRanges: [{ from: "12345000", to: "12345199" }],
      feeCents: 500,
      minOrderCents: null,
      etaMinutes: 35,
      isActive: true,
    },
  ],
};

const operation: Operation = {
  mode: "open",
  timeZone: "America/Sao_Paulo",
  shifts: [],
  scheduleDays: null,
};

const rules: CheckoutRules = {
  operation,
  delivery,
  acceptsPickup: true,
  payments: ["pix", "cash", "card"],
  productsCents: 5000,
};

const filled: CheckoutForm = {
  ...emptyCheckout,
  name: "Ana Souza",
  phone: "(11) 91234-5678",
  cep: "12345-100",
  street: "Rua das Flores",
  number: "120",
  neighborhood: "Centro",
  payment: "pix",
};

const parse = (changes: Partial<CheckoutForm>, change?: Partial<CheckoutRules>) =>
  checkoutSchema({ ...rules, ...change }).safeParse({ ...filled, ...changes });

/** As mensagens por campo, como a tela mostra. */
function errorsOf(...args: Parameters<typeof parse>) {
  const { error } = parse(...args);
  return Object.fromEntries(
    (error?.issues ?? []).map(({ path, message }) => [path[0], message]),
  );
}

describe("um pedido completo", () => {
  test("para entregar, sai limpo e sem formatação", () => {
    const { data } = parse({ name: "  Ana Souza ", complement: "Apto 32" });

    expect(data).toEqual({
      name: "Ana Souza",
      phone: "11912345678",
      address: {
        cep: "12345100",
        street: "Rua das Flores",
        number: "120",
        neighborhood: "Centro",
        complement: "Apto 32",
        reference: "",
      },
      payment: "pix",
      changeForCents: null,
      scheduledFor: null,
    });
  });

  test("para retirar, o endereço não conta nem se estiver pela metade", () => {
    const { data } = parse({ receiving: "pickup", cep: "123", street: "" });

    expect(data?.address).toBeNull();
  });
});

describe("o que falta preencher", () => {
  test("aparece tudo de uma vez", () => {
    expect(errorsOf(emptyCheckout)).toEqual({
      name: "Diga seu nome.",
      phone: "Confira o telefone, com DDD.",
      cep: "Confira o CEP: são 8 números.",
      street: "Diga a rua.",
      number: 'Diga o número, ou "S/N".',
      neighborhood: "Diga o bairro.",
      payment: "Escolha como vai pagar.",
    });
  });

  test("na retirada, só nome, telefone e pagamento", () => {
    const errors = errorsOf({ ...emptyCheckout, receiving: "pickup" });

    expect(Object.keys(errors)).toEqual(["name", "phone", "payment"]);
  });
});

describe("telefone", () => {
  test.each(["(11) 91234-5678", "(11) 3123-4567", "21987654321"])(
    "aceita %s",
    (phone) => {
      expect(errorsOf({ phone })).toEqual({});
    },
  );

  test.each([
    ["sem DDD", "91234-5678"],
    ["celular com um número a menos", "(11) 9123-4567"],
    ["celular que não começa com 9", "(11) 81234-5678"],
    ["DDD que não existe", "(10) 91234-5678"],
  ])("recusa %s", (_, phone) => {
    expect(errorsOf({ phone })).toHaveProperty("phone");
  });
});

describe("endereço fora da área", () => {
  const refusal = "Ainda não entregamos nesse endereço. Quer retirar no balcão?";

  test("de outra cidade, o erro é do CEP", () => {
    expect(errorsOf({ cep: "99999-000" })).toEqual({ cep: refusal });
  });

  test("na cidade, quem decide é o bairro", () => {
    const cep = "12345-900";

    expect(errorsOf({ cep, neighborhood: "Longe" })).toEqual({
      neighborhood: refusal,
    });
    expect(errorsOf({ cep, neighborhood: "vila nova" })).toEqual({});
  });
});

describe("pagamento", () => {
  test("só o que o restaurante aceita", () => {
    expect(errorsOf({ payment: "card" }, { payments: ["pix"] })).toEqual({
      payment: "Escolha como vai pagar.",
    });
  });

  test("retirada desligada pelo restaurante é recusada", () => {
    expect(
      errorsOf({ receiving: "pickup" }, { acceptsPickup: false }),
    ).toEqual({ receiving: "A retirada não está disponível." });
  });
});

describe("troco", () => {
  // 50 reais em produtos e 5 de entrega.
  const change = (changeFor: string, more: Partial<CheckoutForm> = {}) =>
    parse({ payment: "cash", changeFor, ...more });

  test.each([
    ["100", 10000],
    ["R$ 60,50", 6050],
    ["", null],
    // Valor certinho não precisa de troco.
    ["55", null],
  ])("%j vira %j", (typed, cents) => {
    expect(change(typed).data?.changeForCents).toBe(cents);
  });

  test("precisa passar do total, já com a entrega", () => {
    expect(errorsOf({ payment: "cash", changeFor: "52" })).toEqual({
      changeFor: "O total é R$\u00a055,00. O valor precisa ser maior.",
    });
    expect(change("52", { receiving: "pickup" }).data?.changeForCents).toBe(
      5200,
    );
  });

  test("de R$ 200 para cima é erro de digitação", () => {
    expect(errorsOf({ payment: "cash", changeFor: "1000" })).toEqual({
      changeFor: "O troco daria R$\u00a0945,00. Confira o valor.",
    });
    expect(errorsOf({ payment: "cash", changeFor: "255" })).toEqual({
      changeFor: "O troco daria R$\u00a0200,00. Confira o valor.",
    });
    expect(change("254,99").data?.changeForCents).toBe(25499);
  });

  test("o teto do troco conta a partir do total com a entrega", () => {
    expect(change("254").data?.changeForCents).toBe(25400);
    expect(
      errorsOf({ payment: "cash", changeFor: "254", receiving: "pickup" }),
    ).toHaveProperty("changeFor");
  });

  test("texto que não é valor é recusado", () => {
    expect(errorsOf({ payment: "cash", changeFor: "nota de cem" })).toEqual({
      changeFor: "Escreva só o valor, como 100.",
    });
  });

  test("não conta em outra forma de pagamento", () => {
    expect(parse({ payment: "pix", changeFor: "1" }).data?.changeForCents).toBe(
      null,
    );
  });
});

test("texto maior que o campo não passa", () => {
  expect(errorsOf({ reference: "a".repeat(121) })).toHaveProperty("reference");
});

describe("horário marcado", () => {
  // Terça, 22/12/2026, 17h em São Paulo.
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-22T17:00:00-03:00") });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const tuesday: Operation = {
    mode: "schedule",
    timeZone: "America/Sao_Paulo",
    shifts: [{ weekday: 2, opensAt: "18:00", closesAt: "23:00" }],
    scheduleDays: 2,
  };
  const open: Operation = { ...tuesday, mode: "open" };
  const slot = "2026-12-22T21:00:00.000Z";
  const scheduled = (
    changes: Partial<CheckoutForm>,
    change: Partial<Operation> = {},
  ) => parse(changes, { operation: { ...tuesday, ...change } });
  const errorFor = (...args: Parameters<typeof scheduled>) =>
    scheduled(...args).error?.issues.map(({ path, message }) => [
      path[0],
      message,
    ]);

  test("aberta e para agora: sem horário, mesmo com um guardado", () => {
    const { data } = parse({ scheduledFor: slot }, { operation: open });
    expect(data?.scheduledFor).toBeNull();
  });

  test("marcando, leva o horário", () => {
    const { data } = parse(
      { when: "later", scheduledFor: slot },
      { operation: open },
    );
    expect(data?.scheduledFor).toBe(slot);
  });

  test("fechada pelo horário, o horário é obrigatório", () => {
    expect(errorFor({})).toEqual([["scheduledFor", "Escolha um horário."]]);
    expect(scheduled({ scheduledFor: slot }).data?.scheduledFor).toBe(slot);
  });

  test.each([
    ["que passou", "2026-12-22T19:00:00.000Z"],
    ["fora do turno", "2026-12-22T20:00:00.000Z"],
    ["longe demais", "2026-12-29T21:00:00.000Z"],
  ])("recusa um horário %s", (_, scheduledFor) => {
    expect(errorFor({ when: "later", scheduledFor })).toEqual([
      [
        "scheduledFor",
        "Esse horário não está mais disponível. Escolha outro.",
      ],
    ]);
  });

  test("quem pediu para marcar não vira pedido para agora sem avisar", () => {
    const lastPassed = { shifts: [], mode: "open" as const };
    expect(errorFor({ when: "later" }, lastPassed)).toEqual([
      ["scheduledFor", "Escolha um horário."],
    ]);
  });

  test.each([
    ["desligado", { scheduleDays: null }],
    ["fechado no botão", { mode: "closed" as const }],
  ])("agendamento %s: nada muda", (_, change) => {
    const { data } = scheduled({ when: "later", scheduledFor: slot }, change);
    expect(data?.scheduledFor).toBeNull();
  });

  test("fechada e sem horário nenhum, o campo não é cobrado", () => {
    expect(scheduled({}, { shifts: [] }).data?.scheduledFor).toBeNull();
  });
});
