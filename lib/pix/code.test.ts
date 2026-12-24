import { expect, test } from "vitest";
import { buildPayload, crc16, pixCode, testPixCode } from "./code";

/** Chave aleatória dos exemplos do Banco Central. */
const KEY = "123e4567-e12b-12d1-a456-426655440000";

/** Manual de Padrões para Iniciação do Pix, §2.6.3. */
const STATIC = `00020126580014br.gov.bcb.pix0136${KEY}5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D`;

const receiver = { key: KEY, name: "Fulano de Tal", city: "BRASILIA" };
const order = { receiver, amountCents: 8690, orderNumber: 142 };

test.each([
  STATIC,
  `00020126580014br.gov.bcb.pix0136${KEY}5204000053039865406100.505802BR5913Fulano de Tal6008BRASILIA62070503***80740014br.gov.bcb.pix2552pix.example.com/rec/2353c790eefb11eaadc10242ac12000263042875`,
  // Manual do BR Code, §2.2.
  `00020104141234567890123426580014BR.GOV.BCB.PIX0136${KEY}27300012BR.COM.OUTRO011001234567895204000053039865406123.455802BR5917NOME DO RECEBEDOR6008BRASILIA61087007490062190515RP12345678-201980390012BR.COM.OUTRO01190123.ABCD.3456.WXYZ6304AD38`,
])("o verificador dos exemplos publicados", (published) => {
  expect(crc16(published.slice(0, -4))).toBe(published.slice(-4));
});

test("sem valor nem identificador, monta o exemplo do manual byte a byte", () => {
  expect(buildPayload(receiver)).toBe(STATIC);
});

test("com o valor e o número do pedido", () => {
  expect(pixCode(order)).toBe(
    `00020126580014br.gov.bcb.pix0136${KEY}520400005303986540586.905802BR5913Fulano de Tal6008BRASILIA62130509PEDIDO1426304C54B`,
  );
});

test("o verificador mantém o zero à esquerda", () => {
  expect(pixCode({ ...order, orderNumber: 104 })).toMatch(/63040E6F$/);
});

test("nome e cidade sem acento, cortados, com o tamanho contado depois", () => {
  const code = pixCode({
    ...order,
    receiver: {
      key: KEY,
      name: "  João\u00a0  da Conceição Ãlves de Araújo Neto ",
      city: "Campo Limpo do Norte 🍲",
    },
  });

  // 25 e 15 caracteres; a cidade termina em espaço no corte, que sai.
  expect(code).toContain("5925Joao da Conceicao Alves d6014Campo Limpo do62");
});

test("o que não tem equivalente some", () => {
  const code = pixCode({
    ...order,
    receiver: { ...receiver, name: "Zé ß Ø 🍲 Bar", city: "Itu " },
  });

  expect(code).toContain("5906Ze Bar");
  expect(code).toContain("6003Itu62");
});

test("a chave é formatada antes de entrar", () => {
  const code = pixCode({
    ...order,
    receiver: { ...receiver, key: "(11) 91234-5678" },
  });

  expect(code).toContain("26360014br.gov.bcb.pix0114+5511912345678");
});

test.each([
  ["chave não reconhecida", { receiver: { ...receiver, key: "minha chave" } }],
  ["nome vazio", { receiver: { ...receiver, name: " 🍲 " } }],
  ["cidade vazia", { receiver: { ...receiver, city: "" } }],
  ["valor zero", { amountCents: 0 }],
  ["valor negativo", { amountCents: -100 }],
  ["valor quebrado", { amountCents: 10.5 }],
])("sem código: %s", (_, changes) => {
  expect(pixCode({ ...order, ...changes })).toBeNull();
});

test("o copia e cola de teste é o do pedido, de 1 centavo e pedido 0", () => {
  expect(testPixCode(receiver)).toBe(pixCode({ ...order, amountCents: 1, orderNumber: 0 }));
  expect(testPixCode(receiver)).toContain("54040.01");
  expect(testPixCode({ ...receiver, key: "minha chave" })).toBeNull();
});
