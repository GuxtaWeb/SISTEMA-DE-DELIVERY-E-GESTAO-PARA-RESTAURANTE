// A página inicial sem banner cadastrado: os hambúrgueres no meio do fogo.
import type { Locator } from "@playwright/test";
import { clashes } from "./medidas";
import { expect, overflow, test, untilReady } from "./support";

const tab = (opening: Locator, name: string) =>
  opening.getByRole("button", { name, exact: true });

const expectCurrent = (opening: Locator, name: string, timeout?: number) =>
  expect(tab(opening, name)).toHaveAttribute("aria-current", "true", { timeout });

const moving = (opening: Locator) =>
  opening.evaluate((root) =>
    root
      .getAnimations({ subtree: true })
      .filter(({ playState }) => playState === "running")
      .map((animation) => (animation as CSSAnimation).animationName),
  );

test("os hambúrgueres trocam pela aba e pela seta, e levam ao cardápio", async ({
  page,
  opening,
}) => {
  await page.goto("/");
  await expectCurrent(opening, "Duplo");
  // Com "reduzir movimento", nada entra deslizando nem fica flutuando.
  expect(await moving(opening)).toEqual([]);
  await untilReady(tab(opening, "Bacon"));
  await tab(opening, "Bacon").click();
  await expectCurrent(opening, "Bacon");
  await opening.getByRole("button", { name: "Próximo hambúrguer" }).click();
  await expectCurrent(opening, "Horta");
  // Os outros três não ficam para trás, nem para quem ouve a página.
  await expect(opening.getByRole("img")).toHaveCount(1);
  expect(await clashes(opening)).toEqual([]);
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  await opening.getByRole("link", { name: "Ver o cardápio" }).click();
  await expect(page).toHaveURL(/\/cardapio$/);
});

test.describe("com movimento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("troca sozinha, obedece à pausa e volta inteira do cardápio", async ({
    page,
    opening,
  }) => {
    await page.goto("/");
    await expectCurrent(opening, "Bacon", 30_000);
    await opening.getByRole("button", { name: "Pausar a animação" }).click();
    // Mais do que os cinco segundos de um hambúrguer.
    await page.waitForTimeout(6_500);
    await expectCurrent(opening, "Bacon");

    await opening.getByRole("link", { name: "Ver o cardápio" }).click();
    await expect(page).toHaveURL(/\/cardapio$/);
    await page.goBack();
    await tab(opening, "Combo").click();
    await expectCurrent(opening, "Combo");
    await expect(opening.getByRole("img")).toHaveCount(1);
    // O fogo é refeito na volta, sem deixar o anterior por baixo.
    expect(await opening.locator("canvas").count()).toBeLessThanOrEqual(2);
  });
});
