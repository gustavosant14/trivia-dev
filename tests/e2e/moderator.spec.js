// Consola del moderador: final, nueva partida, modo pantalla única y confirmaciones.
import { correctOption, currentPage, expect, startGame, test } from "./harness.js";
import { POINTS, RAPID_MAX } from "../../src/config.js";
import { TEAM_Q } from "../../src/data/questions.js";

test("terminar pide confirmación y muestra ganador, destacados y ranking a todos", async ({ room }) => {
  const host = await room.host();
  const players = { Ana: await room.player("Ana"), Beto: await room.player("Beto") };
  await startGame(host, ["Ana", "Beto"]);
  const first = await currentPage(host, players);
  await first.locator('[data-pick="vf-10"]').click();
  await first.getByRole("button", { name: await correctOption(first) }).click();
  await expect(host.locator(".result.ok")).toBeVisible();

  const finish = host.locator("#finish");
  await finish.click();
  await expect(finish).toHaveText("¿Terminar? Toca de nuevo");
  await expect(host.locator(".winner")).toHaveCount(0);
  await finish.click();

  for (const page of [host, players.Ana, players.Beto]) {
    await expect(page.locator(".winner")).toContainText("¡Ganan");
    await expect(page.locator(".awards")).toContainText("Jugador estrella");
    await expect(page.locator(".awards")).toContainText("Respuesta más rápida");
    await expect(page.locator(".ranking tbody tr")).toHaveCount(2);
  }

  await host.getByRole("button", { name: "Nueva partida con los mismos jugadores" }).click();
  await expect(host.locator("#stage")).toContainText("Sala de espera");
  await expect(host.locator(".roster")).toContainText("Ana");
  await expect(players.Beto.locator("#stage")).toContainText("Sala de espera");
});

test("la sala de espera muestra el QR y el link para entrar", async ({ room }) => {
  const host = await room.host();
  await expect(host.locator(".qr svg")).toBeVisible();
  await expect(host.locator(".invite")).toContainText("/artifact/");
});

test("sin sala en vivo funciona en una sola pantalla con atajos de teclado", async ({ page }) => {
  await page.goto("/artifact/");
  await expect(page.locator("#conn")).toContainText("Modo pantalla única");
  for (const name of ["Ana", "Beto"]) {
    await page.getByPlaceholder("Agregar jugador a mano").fill(name);
    await page.getByRole("button", { name: "Agregar", exact: true }).click();
  }
  await page.getByRole("button", { name: "Armar 2 equipos al azar" }).click();
  await page.getByRole("button", { name: "Comenzar juego" }).click();
  await page.locator('[data-pick="vf-30"]').click();
  await expect(page.locator(".secret")).toHaveText("•");
  await page.keyboard.press("v");
  await expect(page.locator(".secret")).toHaveText(/^[AB]$/);
  const letter = await page.locator(".secret").textContent();
  await page.keyboard.press(letter.toLowerCase());
  await expect(page.locator(".result.ok")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator(".board")).toBeVisible();
  await page.keyboard.press("s");
  await expect(page.locator(".turn .eyebrow")).toContainText("Turno 3");
});

test("partida completa de principio a fin: 24 casillas, ronda relámpago y final", async ({ room }) => {
  test.slow();
  const host = await room.host();
  const ana = await room.player("Ana");
  await room.player("Beto");
  await startGame(host, ["Ana", "Beto"]);

  // El moderador puede elegir y responder por los jugadores (cuando lo dicen en voz alta).
  for (let i = 0; i < 24; i++) {
    await host.locator(".board.pickable .cell:not(:disabled)").first().click();
    await expect(host.locator("#qText")).toBeVisible();
    const answer = await correctOption(host);
    if (answer === null) await host.getByRole("button", { name: "✓ Correcta" }).click();
    else await host.locator(".opt", { hasText: answer }).first().click();
    await expect(host.locator(".result.ok")).toBeVisible();
    if (i < 23) await host.getByRole("button", { name: "Siguiente turno →" }).click();
  }

  await host.getByRole("button", { name: /Ronda relámpago del equipo \(\d+ preguntas\)/ }).click();
  let rapid = 0;
  while (await host.locator("#qText").isVisible()) {
    rapid++;
    await expect(host.locator(".tag").first()).toContainText("Ronda relámpago");
    await host
      .getByRole("button", { name: /Correcta|Marcar sin respuesta/ })
      .first()
      .click();
    await host.getByRole("button", { name: /Siguiente ⚡|Ver resultado final/ }).click();
  }
  expect(rapid).toBe(Math.min(RAPID_MAX, TEAM_Q.length - POINTS.length));

  await expect(host.locator(".winner")).toBeVisible();
  await expect(ana.locator(".winner")).toBeVisible();
  await expect(ana.locator(".board .cell.used")).toHaveCount(24);
  await expect(host.locator("#console")).toContainText("Nueva partida con los mismos jugadores");
});
