// O que se toca antes de a página ficar pronta: internet lenta, celular fraco.
import type { Page } from "@playwright/test";
import { expect, sql, test, untilReady } from "./support";

const addButton = (page: Page) =>
  page.getByRole("button", { name: /^Adicionar\s*R\$/ });

/** Abre com os scripts presos: a página aparece, mas o React ainda não chegou. */
async function openSlowly(page: Page, path: string) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(path, { waitUntil: "commit" });
  await expect(addButton(page)).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.dataset.sameVisit = "sim";
  });
  return async () => {
    const isReady = await addButton(page).evaluate((node) =>
      Object.keys(node).some((key) => key.startsWith("__react")),
    );
    expect(isReady, "a página ficou pronta antes do toque").toBe(false);
    release();
  };
}

type Item = { options: { optionId: string }[]; note: string; quantity: number };

const readCart = (page: Page): Promise<Item[]> =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("carrinho") ?? '{"items":[]}').items,
  );

/** Quem recarrega perde a marca, e o endereço ganha os nomes dos campos. */
async function expectSameVisit(page: Page, path: string) {
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
  await expect(page.locator("html")).toHaveAttribute("data-same-visit", "sim");
}

test("Adicionar tocado cedo põe um item só, sem recarregar", async ({ page }) => {
  const path = "/produto/x-tacho";
  const release = await openSlowly(page, path);
  // Sem resposta, quem tem pressa toca de novo.
  await addButton(page).click({ noWaitAfter: true });
  await addButton(page).click({ noWaitAfter: true });
  await release();

  await expect(page.getByText("X-Tacho no carrinho").first()).toBeVisible();
  await expectSameVisit(page, path);
  expect((await readCart(page)).map(({ quantity }) => quantity)).toEqual([1]);
});

test("o que foi escolhido cedo vai junto para o carrinho", async ({ page }) => {
  const path = "/produto/pizza-de-calabresa";
  const largest = sql(`select o.id from public.product_options o
    join public.product_option_groups g on g.id = o.group_id
    join public.product_option_group_links l on l.group_id = g.id
    join public.products p on p.id = l.product_id
    where p.slug = 'pizza-de-calabresa' and g.kind = 'size'
    order by o.sort_order desc limit 1;`);
  const release = await openSlowly(page, path);
  const sizes = page.locator("[data-group]").first().getByRole("radio");
  await sizes.last().check({ force: true });
  await page.getByLabel("Alguma observação?").fill("Bem assada");
  await addButton(page).click({ noWaitAfter: true });
  await release();

  await expect(page.getByText("Pizza de calabresa no carrinho").first()).toBeVisible();
  await expectSameVisit(page, path);
  const items = await readCart(page);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    options: [{ optionId: largest, quantity: 1 }],
    note: "Bem assada",
    quantity: 1,
  });
});

test("o preço acompanha o tamanho marcado cedo", async ({ page }) => {
  const release = await openSlowly(page, "/produto/pizza-de-calabresa");
  const [size, removal] = [
    page.getByRole("radio", { name: /^Família/ }),
    page.getByRole("checkbox", { name: "Sem azeitona" }),
  ];
  const price = async (radio: typeof size) =>
    (await page.locator("label").filter({ has: radio }).innerText()).match(/R\$\s*[\d.,]+/)![0];
  const expected = await price(size);
  await expect(addButton(page)).not.toContainText(expected);
  await size.check({ force: true });
  await removal.check({ force: true });
  await release();

  await expect(addButton(page)).toContainText(expected);
  await expect(size).toBeChecked();
  await expect(removal).toBeChecked();

  // E mudar de ideia depois continua valendo.
  const other = page.getByRole("radio", { name: /^Grande/ });
  await other.check({ force: true });
  await expect(addButton(page)).toContainText(await price(other));
  await removal.uncheck({ force: true });
  await addButton(page).click();
  await expect(page.getByText("Pizza de calabresa no carrinho").first()).toBeVisible();
  expect((await readCart(page))[0].options).toHaveLength(1);
});

test("tocar cedo ao editar um item não põe outro no carrinho", async ({ page }) => {
  await page.goto("/produto/x-tacho");
  await untilReady(addButton(page));
  await addButton(page).click();
  await page.goto("/carrinho");
  const link = page.locator('a[href*="/produto/x-tacho?item="]').filter({ visible: true }).first();
  const path = (await link.getAttribute("href"))!;

  const release = await openSlowly(page, path);
  await addButton(page).click({ noWaitAfter: true });
  await release();

  await expect(page.getByRole("button", { name: /^Salvar/ })).toBeVisible();
  await expectSameVisit(page, path);
  expect((await readCart(page)).map(({ quantity }) => quantity)).toEqual([1]);
});
