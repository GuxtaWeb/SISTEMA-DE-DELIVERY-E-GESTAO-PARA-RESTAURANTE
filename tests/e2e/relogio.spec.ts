// O painel aberto por muito tempo: a virada do dia e a sessão, que vale uma hora.
import type { BrowserContext, WebSocket } from "@playwright/test";
import { localDay, startOfDay } from "@/lib/orders/day";
import { expect, insertOrder, openPanel, orderRow, shiftServer, test } from "./support";

const ZONE = "America/Sao_Paulo";
const MINUTE = 60_000;

const readSession = async (context: BrowserContext) =>
  (await context.cookies())
    .filter(({ name }) => name.includes("auth-token"))
    .map(({ value }) => value)
    .join("");

test("à meia-noite, os encerrados passam a ser os do dia novo", async ({ browser }) => {
  const midnight = startOfDay(localDay(new Date(), ZONE), ZONE);
  const yesterday = localDay(new Date(midnight.getTime() - 1), ZONE);
  const today = localDay(midnight, ZONE);
  const before = insertOrder({ status: "completed", completedAt: new Date(midnight.getTime() - 60 * MINUTE) });
  const after = insertOrder({ status: "completed", completedAt: new Date(midnight.getTime() + MINUTE) });

  // Servidor e navegador voltam para pouco antes da última meia-noite.
  const start = midnight.getTime() - 25_000;
  const panel = await openPanel(browser);
  await panel.clock.install({ time: start });
  await shiftServer(start - Date.now());

  await panel.goto("/admin/pedidos");
  await panel.getByRole("button", { name: /^Encerrados/ }).click();
  await expect(panel.getByLabel("Dia", { exact: true })).toHaveValue(yesterday);
  await expect(orderRow(panel, before)).toBeVisible();
  await expect(orderRow(panel, after)).toHaveCount(0);

  // Ninguém toca na tela: ela confere a cada 30 segundos.
  await expect(panel.getByLabel("Dia", { exact: true })).toHaveValue(today, { timeout: 70_000 });
  await expect(orderRow(panel, after)).toBeVisible();
  await expect(orderRow(panel, before)).toHaveCount(0);

  await panel.goto("/admin/financeiro?periodo=hoje");
  await expect(
    panel.getByRole("list", { name: "Indicadores" }).getByRole("listitem").filter({ hasText: "Vendas concluídas" }),
  ).toContainText("1");
});

/** Guarda os tokens que a página manda pelo tempo real. */
function watchTokens(tokens: Set<string>) {
  return (socket: WebSocket) => {
    socket.on("framesent", ({ payload }) => {
      const found = String(payload).match(/"access_token":"([^"]+)"/);
      if (found) tokens.add(found[1]);
    });
  };
}

test("o painel troca o acesso antes de vencer e continua ao vivo", async ({ browser }) => {
  test.setTimeout(150_000);
  const panel = await openPanel(browser);
  const tokens = new Set<string>();
  panel.on("websocket", watchTokens(tokens));

  // Para os dois relógios, já se passaram 58 minutos e 20 segundos.
  const shift = 3_500_000;
  await panel.clock.install({ time: Date.now() + shift });
  await shiftServer(shift);
  await panel.goto("/admin/pedidos");
  await expect.poll(() => tokens.size).toBeGreaterThan(0);
  const session = await readSession(panel.context());
  expect(session).not.toBe("");

  await expect.poll(() => tokens.size, { timeout: 90_000 }).toBeGreaterThan(1);
  expect(await readSession(panel.context())).not.toBe(session);

  const id = insertOrder();
  await expect(orderRow(panel, id)).toBeVisible({ timeout: 8_000 });
  await expect(panel.getByText("Sem tempo real")).toHaveCount(0);
  await expect(panel).toHaveURL(/\/admin\/pedidos/);
});

test("uma hora de verdade com o painel parado", async ({ browser, browserName }) => {
  test.skip(!process.env.E2E_ONE_HOUR, "leva 65 minutos: npm run e2e -- --uma-hora");
  test.skip(browserName !== "chromium", "uma vez basta");
  test.setTimeout(75 * MINUTE);
  const panel = await openPanel(browser);
  const tokens = new Set<string>();
  panel.on("websocket", watchTokens(tokens));
  await panel.goto("/admin/pedidos");
  await expect.poll(() => tokens.size).toBeGreaterThan(0);

  await panel.waitForTimeout(65 * MINUTE);
  expect(tokens.size).toBeGreaterThan(1);
  const id = insertOrder();
  await expect(orderRow(panel, id)).toBeVisible({ timeout: 8_000 });
  await expect(panel.getByText("Sem tempo real")).toHaveCount(0);
  await panel.goto("/admin/financeiro");
  await expect(panel).toHaveURL(/\/admin\/financeiro/);
});
