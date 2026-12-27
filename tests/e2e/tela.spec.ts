// Detalhes de tela que só um navegador mede.
import type { Page } from "@playwright/test";
import { boxOf, checkProduct, overlaps } from "./medidas";
import { chooseMode, expect, openPanel, sql, test, untilReady } from "./support";

async function checkSaveBar(page: Page) {
  const id = sql("select id from public.categories order by sort_order limit 1;");
  await page.goto(`/admin/categorias/${id}`);
  // O Next deixa por um instante uma cópia escondida da página.
  const scenes = page.locator('fieldset input[type="radio"]').filter({ visible: true });
  await expect(scenes.first()).toBeVisible();
  await untilReady(scenes.first());
  await scenes.and(page.locator(":checked")).focus();
  const total = await scenes.count();
  expect(total).toBeGreaterThan(1);

  for (let step = 0; step < total; step += 1) {
    await page.keyboard.press("ArrowDown");
    // Espera a rolagem parar antes de medir.
    await page.waitForTimeout(150);
    const card = await boxOf(page.locator("label:has(input:focus)"));
    const bar = await boxOf(page.locator("[data-save-bar]"));
    expect(overlaps(card, bar), `cartão ${step + 1} embaixo da barra`).toBe(false);
  }
}

test("a barra de salvar não cobre a cena com o foco", async ({ browser }) => {
  await checkSaveBar(await openPanel(browser));
});

test("o link de voltar não fica por cima da foto do produto", ({ page }) =>
  checkProduct(page));

test("loja só com retirada não anuncia entrega no menu", async ({ page, browser }) => {
  const panel = await openPanel(browser);
  await panel.goto("/admin/pedidos");
  const active = sql("select id from public.delivery_zones where is_active;")
    .split("\n")
    .map((id) => `'${id}'`)
    .join(", ");
  const names = page.locator('a[href="/#entrega"]');
  try {
    sql("update public.delivery_zones set is_active = false;");
    // Salvar no painel é o que renova as páginas prontas.
    await chooseMode(panel, "Fechar agora");
    await page.goto("/");
    await expect(names.first()).toBeAttached();
    for (const text of await names.allTextContents()) {
      expect(text).toBe("Retirada e horários");
    }
  } finally {
    sql(`update public.delivery_zones set is_active = true where id in (${active});`);
    await chooseMode(panel, "Abrir agora");
  }
  await page.goto("/");
  await expect(names.first()).toHaveText("Entrega e horários");
});
