import { randomUUID } from "node:crypto";
import {
  addToCart,
  chooseMode,
  countOrders,
  createProduct,
  CUSTOMER,
  expect,
  fillCheckout,
  insertOrder,
  openPanel,
  readPlaced,
  sendButton,
  sql,
  test,
  visitorClient,
} from "./support";

test.describe("com o checkout aberto", () => {
  test("a loja que fecha no meio não recebe o pedido", async ({ page, browser }) => {
    const panel = await openPanel(browser);
    const product = await createProduct(panel);
    await addToCart(page, product);
    await fillCheckout(page, { receiving: "pickup", payment: "Dinheiro" });

    await chooseMode(panel, "Fechar agora");

    await sendButton(page).click();
    await expect(page.getByText("O restaurante não está recebendo pedidos agora.").first()).toBeVisible();
    expect(countOrders(product.id)).toBe(0);
    // O carrinho fica guardado para quando a loja abrir.
    await page.goto("/carrinho");
    await expect(page.getByText(product.name).first()).toBeVisible();
    await chooseMode(panel, "Abrir agora");
  });

  test("o preço que muda no meio pede nova confirmação", async ({ page, browser }) => {
    const product = await createProduct(await openPanel(browser));
    await addToCart(page, product);
    await fillCheckout(page, { receiving: "pickup", payment: "Dinheiro" });
    sql(`update public.products set price_cents = 5000 where id = '${product.id}';`);

    await sendButton(page).click();
    await expect(page.getByText(/O total mudou de R\$\s45,50 para R\$\s50,00/).first()).toBeVisible();
    expect(countOrders(product.id)).toBe(0);

    await page.getByRole("button", { name: /Confirmar R\$\s50,00/ }).click();
    const { id } = await readPlaced(page);
    expect(sql(`select total_cents from public.orders where id = '${id}';`)).toBe("5000");
  });

  test("o produto que esgota no meio não é vendido", async ({ page, browser }) => {
    const product = await createProduct(await openPanel(browser));
    await addToCart(page, product);
    await fillCheckout(page, { receiving: "pickup", payment: "Dinheiro" });
    sql(`update public.products set is_available = false where id = '${product.id}';`);

    await sendButton(page).click();
    await expect(page.getByText(`Mudou ou saiu do cardápio: ${product.name}.`).first()).toBeVisible();
    expect(countOrders(product.id)).toBe(0);
  });

  test("fora da região de entrega não dá para finalizar", async ({ page, browser }) => {
    const product = await createProduct(await openPanel(browser));
    await addToCart(page, product);
    await fillCheckout(page, { receiving: "delivery", payment: "Dinheiro", cep: "01001-000" });
    await expect(page.getByText(/não entrega/i).first()).toBeVisible();
    await sendButton(page).click();
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/\/checkout$/);
    expect(countOrders(product.id)).toBe(0);
  });

  test("a internet que cai ao enviar não perde nem duplica o pedido", async ({ page, browser }) => {
    const product = await createProduct(await openPanel(browser));
    await addToCart(page, product);
    await fillCheckout(page, { receiving: "pickup", payment: "Dinheiro" });

    // O pedido chega ao servidor, mas a resposta se perde; depois, nada mais passa.
    let isDown = true;
    await page.route("**/checkout**", async (route) => {
      const request = route.request();
      if (!isDown || request.method() !== "POST") return route.fallback();
      if (!request.url().endsWith("/enviado")) await route.fetch().catch(() => {});
      await route.abort("connectionreset");
    });
    await sendButton(page).click();
    await expect(page.getByText("Não deu para confirmar o envio.").first()).toBeVisible({ timeout: 45_000 });
    await expect.poll(() => countOrders(product.id)).toBe(1);

    isDown = false;
    // Sozinha ou no segundo toque, a página acha o pedido que já entrou.
    await sendButton(page).click({ timeout: 5_000 }).catch(() => {});
    await readPlaced(page);
    expect(countOrders(product.id)).toBe(1);
  });
});

test("visitante e conta sem permissão não entram no painel", async ({ page, browser }) => {
  const id = insertOrder();
  const number = sql(`select number from public.orders where id = '${id}';`);
  for (const path of ["pedidos", `pedidos?pedido=${number}`, "financeiro", "clientes", "configuracoes"]) {
    await page.goto(`/admin/${path}`);
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByText(CUSTOMER)).toHaveCount(0);
  }
  const answer = await page.request.get("/admin/pedidos/lista", { maxRedirects: 0 });
  expect(answer.status()).toBeGreaterThanOrEqual(300);
  expect(await answer.text()).not.toContain(CUSTOMER);

  const stranger = await openPanel(browser, { role: "none" });
  await stranger.goto("/admin/pedidos");
  await expect(stranger).toHaveURL(/\/admin\/login/);
  await expect(stranger.getByText(CUSTOMER)).toHaveCount(0);
});

test("ninguém abre o pedido de outra pessoa", async ({ page }) => {
  const id = insertOrder();
  // O número e o id de dentro não abrem nada: só o código do link.
  for (const guess of [id, randomUUID(), "1"]) {
    await page.goto(`/pedido/${guess}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Não achamos\s*este pedido/);
    await expect(page.getByText(CUSTOMER)).toHaveCount(0);
  }
  const visitor = visitorClient();
  const { data } = await visitor.from("orders").select("id");
  expect(data ?? []).toEqual([]);

  const token = sql(`select public_token from public.orders where id = '${id}';`);
  await page.goto(`/pedido/${token}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Recebemos\s*seu pedido/);
});

test("a loja fechada avisa antes do checkout", async ({ page, browser }) => {
  const panel = await openPanel(browser);
  await panel.goto("/admin/pedidos");
  await chooseMode(panel, "Fechar agora");
  await expect
    .poll(async () => {
      await page.goto("/cardapio");
      return page.getByText(/fechad/i).count();
    })
    .toBeGreaterThan(0);
  await chooseMode(panel, "Abrir agora");
});
