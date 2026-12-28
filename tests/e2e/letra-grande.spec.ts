// As telas com a letra do navegador em dobro, no celular.
import type { Page } from "@playwright/test";
import { boxOf, checkProduct, clashes, overlaps } from "./medidas";
import {
  addToCart,
  createProduct,
  expect,
  fillCheckout,
  insertOrder,
  openPanel,
  overflow,
  test,
} from "./support";

// A letra padrão do navegador, como em quem a aumenta nas configurações: é ela
// que as media queries em `rem` seguem. O WebKit não tem essa opção.
test.use({
  launchOptions: [
    async ({ browserName }, provide) => {
      await provide(
        browserName === "chromium"
          ? { args: ["--blink-settings=defaultFontSize=32"] }
          : browserName === "firefox"
            ? { firefoxUserPrefs: { "font.size.variable.x-western": 32 } }
            : {},
      );
    },
    { scope: "worker" },
  ],
});

test.beforeEach(({ viewport }) => {
  test.skip(viewport?.width !== 360, "o aperto é no celular");
});

/** O texto do navegador em dobro; sem essa opção (WebKit), a letra da página. */
async function enlarge(page: Page) {
  await page.addInitScript(() => {
    const apply = () => {
      if (getComputedStyle(document.documentElement).fontSize === "16px") {
        document.documentElement.style.fontSize = "200%";
      }
    };
    if (document.documentElement) apply();
    document.addEventListener("DOMContentLoaded", apply);
  });
  return page;
}

test("o número de pedidos não cobre o ícone do menu", async ({ browser }) => {
  for (let count = 0; count < 12; count += 1) insertOrder();
  const panel = await enlarge(await openPanel(browser));
  await panel.goto("/admin/pedidos");
  const link = panel.locator('nav[data-stacked] a[href="/admin/pedidos"]');
  const badge = link.locator("[data-badge]");
  await expect(badge).toHaveText(/^\d{2,}$/);
  expect(overlaps(await boxOf(badge), await boxOf(link.locator("svg")))).toBe(false);
  const inside = await boxOf(link);
  const box = await boxOf(badge);
  expect(box.x).toBeGreaterThanOrEqual(inside.x - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(inside.x + inside.width + 1);
  expect(await overflow(panel)).toBeLessThanOrEqual(0);
});

test("o link de voltar não fica por cima da foto do produto", async ({ page, browserName }) =>
  // No WebKit só a letra da página cresce, e as media queries em `rem` que
  // desmontam as linhas não ligam: a largura não vale como medida.
  checkProduct(await enlarge(page), { checkWidth: browserName !== "webkit" }));

test("as abas e o convite da abertura não se embolam", async ({ page, opening }) => {
  await enlarge(page);
  await page.goto("/");
  await expect(opening.getByRole("link", { name: "Ver o cardápio" })).toBeVisible();
  expect(await clashes(opening)).toEqual([]);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("a comanda do checkout cabe na tela", async ({ page, browser }) => {
  const product = await createProduct(await openPanel(browser));
  await enlarge(page);
  await addToCart(page, product);
  await fillCheckout(page, { receiving: "delivery", payment: "Dinheiro" });
  const ticket = page.getByRole("region", { name: "Confira o pedido" });
  const excess = await ticket.evaluate((section) => {
    const width = document.documentElement.clientWidth;
    return Math.max(
      ...Array.from(section.querySelectorAll("*"), (node) => node.getBoundingClientRect())
        .filter((box) => box.width > 1)
        .map((box) => box.right - width),
    );
  });
  expect(excess).toBeLessThanOrEqual(1);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
