import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

// La prueba en vivo necesita MOD_KEY (la misma del build de Netlify).
if (existsSync(".env")) process.loadEnvFile(".env");

const PORT = 4174;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 8_000 },
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // En local usa el Chrome instalado; en CI, el Chromium que instala Playwright.
    channel: process.env.CI ? undefined : "chrome",
    trace: "retain-on-failure",
  },
  projects: [
    // Sala simulada: rápida, sin internet. Es la que corre en CI.
    { name: "local", testIgnore: "live.spec.js" },
    // Contra Supabase de verdad, con el build de Netlify. Se corre a mano antes de publicar.
    { name: "live", testMatch: "live.spec.js", timeout: 90_000, expect: { timeout: 15_000 } },
  ],
  webServer: {
    command: `node scripts/serve.mjs dist ${PORT}`,
    url: `http://127.0.0.1:${PORT}/artifact/`,
    reuseExistingServer: !process.env.CI,
  },
});
