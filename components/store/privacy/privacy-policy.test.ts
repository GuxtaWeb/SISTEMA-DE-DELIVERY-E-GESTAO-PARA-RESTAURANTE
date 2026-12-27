import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { PrivacyPolicy } from "./privacy-policy";

const policy = (
  approvedOn: string | null,
  contact: { phone: string | null; whatsapp: string | null },
) =>
  renderToString(
    createElement(PrivacyPolicy, {
      restaurant: { name: "Loja de prova", ...contact },
      approvedOn,
    }),
  ).replaceAll("<!-- -->", "");

test("sem aprovação, diz que é rascunho; aprovada, diz o dia", () => {
  const contact = { phone: null, whatsapp: null };

  expect(policy(null, contact)).toContain("Rascunho.");
  const approved = policy("2027-01-31", contact);
  expect(approved).toContain("Aprovada pelo restaurante em 31/01/2027.");
  expect(approved).not.toContain("Rascunho");
});

test("o pedido de apagar leva ao contato do restaurante, se houver", () => {
  const html = policy(null, { phone: "(11) 3000-0000", whatsapp: "11900000001" });

  expect(html).toContain('href="tel:1130000000"');
  expect(html).toContain('href="https://wa.me/5511900000001"');
  expect(policy(null, { phone: null, whatsapp: null })).toContain(
    "O contato aparece aqui quando",
  );
});
