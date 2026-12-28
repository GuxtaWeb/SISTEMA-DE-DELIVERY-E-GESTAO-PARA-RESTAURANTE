// Medidas usadas pelos testes de tela.
import type { Locator, Page } from "@playwright/test";
import { expect, overflow, sql } from "./support";

type Box = { x: number; y: number; width: number; height: number };

export async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("O elemento não está na tela.");
  return box;
}

/** Folga de 1 px: as medidas vêm quebradas. */
export const overlaps = (a: Box, b: Box) =>
  a.x + a.width > b.x + 1 &&
  b.x + b.width > a.x + 1 &&
  a.y + a.height > b.y + 1 &&
  b.y + b.height > a.y + 1;

/** O link de voltar e a foto não se tocam e, salvo aviso, a página cabe na largura. */
export async function checkProduct(page: Page, { checkWidth = true } = {}) {
  const slug = sql("select slug from public.products where kind = 'simple' and is_active order by slug limit 1;");
  await page.goto(`/produto/${slug}`);
  const back = page
    .locator('[data-product] a[href^="/cardapio?categoria="]')
    .filter({ visible: true })
    .first();
  await expect(back).toBeVisible();
  const media = page.locator("[data-dish]").locator("img, svg").first();
  await expect(media).toBeVisible();
  // Só o texto: a área de toque é maior e não aparece.
  const text = await back.evaluate((link) => {
    const range = document.createRange();
    range.selectNodeContents(link);
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x, y, width, height };
  });
  expect(overlaps(text, await boxOf(media))).toBe(false);
  if (checkWidth) expect(await overflow(page)).toBeLessThanOrEqual(0);
}

/** Na abertura, os textos e botões que ficam um por cima do outro. O cabeçalho é uma peça só. */
export const clashes = (opening: Locator) =>
  opening.evaluate((root) => {
    const found: { name: string; box: DOMRect }[] = [];
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode;
      // O nome atrás do hambúrguer é para ficar encoberto mesmo.
      if (!text.textContent?.trim() || text.parentElement?.closest("[data-act], header")) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      found.push({ name: text.textContent, box: range.getBoundingClientRect() });
    }
    for (const part of root.querySelectorAll("header, button[aria-label]")) {
      if (part.parentElement?.closest("header")) continue;
      if (!part.checkVisibility({ visibilityProperty: true })) continue;
      found.push({ name: part.ariaLabel ?? part.tagName, box: part.getBoundingClientRect() });
    }
    return found.flatMap((a, order) =>
      found
        .slice(order + 1)
        .filter(
          (b) =>
            Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 &&
            Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 1,
        )
        .map((b) => `${a.name} × ${b.name}`),
    );
  });
