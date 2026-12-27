import { defineConfig, type Project } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) {
  throw new Error("Rode com npm run e2e: ele prepara o banco local e a loja.");
}

const PHONE = { width: 360, height: 740 };
const COMPUTER = { width: 1280, height: 800 };

const projects = (["chromium", "firefox", "webkit"] as const).flatMap(
  (browserName): Project[] => [
    {
      name: `${browserName}-360`,
      use: {
        browserName,
        viewport: PHONE,
        hasTouch: true,
        // O Firefox do Playwright não imita celular.
        isMobile: browserName !== "firefox",
      },
    },
    {
      name: `${browserName}-computador`,
      use: { browserName, viewport: COMPUTER },
    },
  ],
);

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  // Todos usam a mesma loja, o mesmo banco e o mesmo relógio do servidor.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    reducedMotion: "reduce",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    screenshot: "only-on-failure",
    trace: "off",
  },
  projects,
});
