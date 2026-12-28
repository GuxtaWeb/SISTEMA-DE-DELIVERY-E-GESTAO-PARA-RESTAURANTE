import { expect, insertOrder, openPanel, orderRow, sql, test, untilReady } from "./support";

// Com o relógio da página parado, a tela fica para sempre no instante em que
// ignora toques, logo depois de abrir o pedido ou de ele mudar.
test("quem confirma o cancelamento é atendido, mesmo com a tela recém-mudada", async ({ browser }) => {
  const id = insertOrder();
  const status = () => sql(`select status from public.orders where id = '${id}';`);
  const panel = await openPanel(browser);
  await panel.clock.setFixedTime(new Date());
  await panel.goto("/admin/pedidos");
  await orderRow(panel, id).click();

  // A proteção contra o toque duplo continua valendo nos botões da tela.
  const next = panel.getByRole("button", { name: "Confirmar pedido", exact: true });
  await untilReady(next);
  await next.click();
  await panel.waitForTimeout(1_000);
  expect(status()).toBe("pending");

  await panel.getByRole("button", { name: "Cancelar pedido", exact: true }).click();
  await panel.getByRole("alertdialog").getByRole("button", { name: "Cancelar pedido" }).click();
  await expect.poll(status).toBe("cancelled");
});
