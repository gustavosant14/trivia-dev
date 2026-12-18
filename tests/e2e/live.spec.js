// Prueba en vivo: moderador y jugadores en pantallas separadas, conectados por Supabase Realtime.
// Usa una sala nueva en cada corrida, así no molesta a una partida real.
// Correr con: npm run test:live   (necesita el .env con SUPABASE_URL, SUPABASE_KEY y MOD_KEY)
import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { correctOption } from "./harness.js";

const BUILD = "dist/netlify/index.html";
test.skip(!existsSync(BUILD) || !process.env.MOD_KEY, "Falta el build de Netlify o MOD_KEY en el .env");

test("sala en vivo con Supabase: unirse, jugar un turno y entrar tarde", async ({ browser }) => {
  const sala = `e2e-${Date.now().toString(36)}`;
  const contexts = [];
  const errors = [];
  const open = async (url) => {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(url);
    return page;
  };
  const join = async (name) => {
    const page = await open(`/netlify/?sala=${sala}`);
    await page.getByLabel("Tu nombre").fill(name);
    await page.getByRole("button", { name: "Entrar" }).click();
    return page;
  };

  try {
    // Una clave equivocada abre como jugador.
    const intruder = await open(`/netlify/?moderador=equivocada&sala=${sala}`);
    await expect(intruder.getByLabel("Tu nombre")).toBeVisible();
    await intruder.context().close();

    const host = await open(`/netlify/?moderador=${process.env.MOD_KEY}&sala=${sala}`);
    await expect(host.locator("#conn")).toContainText("Sala en vivo");
    await expect(host.locator(".invite")).not.toContainText("moderador=");

    const players = { Ana: await join("Ana"), Beto: await join("Beto") };
    await expect(host.locator(".roster")).toContainText("Ana");
    await expect(host.locator(".roster")).toContainText("Beto");
    await host.getByRole("button", { name: "Armar 2 equipos al azar" }).click();
    await host.getByRole("button", { name: "Comenzar juego" }).click();

    const name = (await host.locator(".turn-name").textContent()).trim();
    const first = players[name];
    await expect(first.locator(".yours")).toBeVisible();
    await first.locator('[data-pick="vf-10"]').click();
    await expect(host.locator("#qText")).toBeVisible();
    await first.getByRole("button", { name: await correctOption(first) }).click();
    for (const page of [host, players.Ana, players.Beto]) await expect(page.locator(".result.ok")).toBeVisible();

    const late = await join("Caro");
    await expect(late.locator(".notice")).toContainText("Entraste con el juego empezado");
    await expect(host.locator("#console")).toContainText("Caro · nuevo");

    // El jugador que recarga vuelve a su lugar.
    await players.Beto.reload();
    await expect(players.Beto.locator("#score")).toContainText("Beto (tú)");
  } finally {
    await Promise.all(contexts.map((c) => c.close().catch(() => {})));
  }
  expect(errors).toEqual([]);
});
