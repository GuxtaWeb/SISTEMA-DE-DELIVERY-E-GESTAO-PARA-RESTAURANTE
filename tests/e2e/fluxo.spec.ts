import type { Page } from "@playwright/test";
import {
  addToCart,
  createAccount,
  createProduct,
  expect,
  fillCheckout,
  orderRow,
  PRICE_CENTS,
  readPlaced,
  sendButton,
  sql,
  test,
  untilReady,
} from "./support";

const cents = (text: string) => Number(text.replace(/\D/g, ""));

async function readFinance(page: Page) {
  await page.goto("/admin/financeiro");
  const figures = page.getByRole("list", { name: "Indicadores" });
  const read = async (label: string) =>
    cents(
      await figures
        .getByRole("listitem")
        .filter({ hasText: label })
        .locator("p")
        .filter({ hasText: /^(R\$\s*)?[\d.,]+$/ })
        .innerText(),
    );
  return {
    gross: await read("Faturamento bruto"),
    completed: await read("Vendas concluídas"),
    fees: await read("Taxas de entrega"),
  };
}

/** Aperta a ação do pedido aberto; o painel ignora toques logo após uma mudança. */
async function act(panel: Page, name: string) {
  const button = panel.getByRole("button", { name, exact: true });
  // Conta a partir da tela pronta: numa máquina lenta, ela demora mais que a espera.
  await untilReady(button);
  await panel.waitForTimeout(700);
  await button.click();
}

test("do cadastro do produto ao financeiro", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const customer = page;
  const panel = await (await browser.newContext()).newPage();

  await test.step("entrar no painel pela tela", async () => {
    const { email, password } = await createAccount("admin");
    await panel.goto("/admin/login");
    await panel.getByLabel("E-mail").fill(email);
    await panel.getByLabel("Senha", { exact: true }).fill(password);
    await panel.getByRole("button", { name: "Entrar" }).click();
    await expect(panel).toHaveURL(/\/admin\/(?!login)/);
  });

  const before = await readFinance(panel);
  const product = await createProduct(panel);

  await test.step("o produto aparece no cardápio", async () => {
    await customer.goto("/cardapio");
    await expect(customer.getByText(product.name).first()).toBeAttached();
  });

  // Aberto antes das compras: os pedidos têm de chegar sozinhos.
  await panel.goto("/admin/pedidos");

  const first = await test.step("comprar com entrega e Pix", async () => {
    await addToCart(customer, product);
    await fillCheckout(customer, { receiving: "delivery", payment: "Pix" });
    await sendButton(customer).click();
    const order = await readPlaced(customer);
    await expect(customer.getByText("Pague com Pix")).toBeVisible();
    return order;
  });

  await test.step("o pedido chega e anda no painel, e a página do cliente acompanha", async () => {
    await orderRow(panel, first.id).click({ timeout: 40_000 });
    const title = customer.getByRole("heading", { level: 1 });
    await act(panel, "Confirmar pedido");
    await expect(title).toHaveText(/Pedido\s*confirmado/, { timeout: 40_000 });

    // Só quem administra diz que o Pix caiu: antes disso, o painel avisa.
    await act(panel, "Começar o preparo");
    const warning = panel.getByRole("alertdialog").or(panel.getByRole("dialog"));
    await expect(warning).toContainText("ainda não foi confirmado");
    await warning.getByRole("button", { name: "Agora não" }).click();
    expect(sql(`select payment_status from public.orders where id = '${first.id}';`)).toBe("pending");
    await act(panel, "Marcar como pago");
    await expect
      .poll(() => sql(`select payment_status from public.orders where id = '${first.id}';`))
      .toBe("paid");

    await act(panel, "Começar o preparo");
    await expect(title).toHaveText(/Pedido\s*em preparo/, { timeout: 40_000 });
    await act(panel, "Saiu para entrega");
    await expect(title).toHaveText(/Saiu\s*para entrega/, { timeout: 40_000 });
    await act(panel, "Concluir pedido");
    await expect(title).toHaveText(/Pedido\s*concluído/, { timeout: 40_000 });
  });

  await test.step("comprar com retirada e dinheiro, com troco", async () => {
    await addToCart(customer, product);
    await fillCheckout(customer, { receiving: "pickup", payment: "Dinheiro" });
    await customer.getByLabel("Troco para quanto?").fill("100");
    await sendButton(customer).click();
    const second = await readPlaced(customer);
    expect(
      sql(`select payment_method || ' ' || change_for_cents || ' ' || total_cents from public.orders where id = '${second.id}';`),
    ).toBe(`cash 10000 ${PRICE_CENTS}`);

    await panel.goto("/admin/pedidos");
    await orderRow(panel, second.id).click();
    const title = customer.getByRole("heading", { level: 1 });
    await act(panel, "Confirmar pedido");
    await expect(title).toHaveText(/Pedido\s*confirmado/, { timeout: 40_000 });
    await act(panel, "Começar o preparo");
    await act(panel, "Pronto para retirada");
    await expect(title).toHaveText(/Pronto\s*para retirar/, { timeout: 40_000 });
    await act(panel, "Concluir pedido");
    await expect(title).toHaveText(/Pedido\s*concluído/, { timeout: 40_000 });
  });

  await test.step("ver as duas vendas no financeiro", async () => {
    const fee = Number(sql(`select delivery_fee_cents from public.orders where id = '${first.id}';`));
    expect(fee).toBeGreaterThan(0);
    expect(await readFinance(panel)).toEqual({
      gross: before.gross + 2 * PRICE_CENTS,
      completed: before.completed + 2,
      fees: before.fees + fee,
    });
  });

  await test.step("cancelar e reembolsar o concluído tira a venda, e reabrir a devolve", async () => {
    const stored = () => sql(`select status from public.orders where id = '${first.id}';`);
    const completedAt = () => sql(`select completed_at from public.orders where id = '${first.id}';`);
    const soldAt = completedAt();
    await panel.goto(`/admin/pedidos?pedido=${sql(`select number from public.orders where id = '${first.id}';`)}`);
    await act(panel, "Cancelar e reembolsar");
    const dialog = panel.getByRole("alertdialog").or(panel.getByRole("dialog"));
    await expect(dialog).toContainText("O sistema não devolve dinheiro");
    await dialog.getByRole("button", { name: "Cancelar e reembolsar" }).click();
    await expect.poll(stored).toBe("cancelled");
    expect(await readFinance(panel)).toEqual({
      gross: before.gross + PRICE_CENTS,
      completed: before.completed + 1,
      fees: before.fees,
    });

    await panel.goBack();
    await act(panel, "Voltar para Concluído");
    await expect.poll(stored).toBe("completed");
    expect(completedAt()).toBe(soldAt);
  });

  await test.step("apagar o produto", async () => {
    await panel.goto(`/admin/produtos/${product.id}`);
    await panel.getByRole("button", { name: "Apagar produto" }).click();
    await panel
      .getByRole("alertdialog")
      .or(panel.getByRole("dialog"))
      .getByRole("button", { name: "Apagar produto" })
      .click();
    await expect(panel).toHaveURL(/\/admin\/produtos$/);
    await customer.goto("/cardapio");
    await expect(customer.locator("h1").first()).toBeVisible();
    await expect(customer.getByText(product.name)).toHaveCount(0);
  });
});
