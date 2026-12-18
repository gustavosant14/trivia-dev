// Gente que entra tarde, se reconecta, o responde preguntas del equipo.
import { currentPage, expect, shownQuestion, startGame, test } from "./harness.js";
import { isAboutName } from "../../src/core/bank.js";
import { ALIASES, PLAYERS } from "../../src/data/questions.js";

test("quien entra con el juego empezado se suma al equipo con menos gente", async ({ room }) => {
  const host = await room.host();
  await room.player("Ana");
  await room.player("Beto");
  await room.player("Caro");
  await startGame(host, ["Ana", "Beto", "Caro"]);

  const late = await room.player("Elena");
  await expect(late.locator(".notice")).toContainText("Entraste con el juego empezado");
  await expect(host.locator("#console")).toContainText("Elena · nuevo");
  await expect(host.locator(".toast")).toContainText("Elena entró y juega con");
  // Quedaron 2 y 2.
  await expect(host.locator("#score .team").nth(0).locator(".chip")).toHaveCount(2);
  await expect(host.locator("#score .team").nth(1).locator(".chip")).toHaveCount(2);
});

test("al recargar la página, el jugador vuelve a su mismo lugar", async ({ room }) => {
  const host = await room.host();
  const ana = await room.player("Ana");
  await room.player("Beto");
  await startGame(host, ["Ana", "Beto"]);
  await ana.reload();
  await expect(ana.locator("#score")).toContainText("Ana (tú)");
  await expect(ana.getByLabel("Tu nombre")).toHaveCount(0);
});

test("si el moderador cargó los nombres a mano, cada jugador toma su lugar al entrar", async ({ room }) => {
  const host = await room.host();
  await host.getByRole("button", { name: /Cargar los \d+ asistentes/ }).click();
  await expect(host.locator(".roster .person")).toHaveCount(PLAYERS.length);
  await room.player(PLAYERS[2]);
  await expect(host.locator(".roster .person")).toHaveCount(PLAYERS.length); // no se duplica
});

test("el moderador puede pasar a alguien de equipo y quitarlo durante el juego", async ({ room }) => {
  const host = await room.host();
  await room.player("Ana");
  await room.player("Beto");
  await room.player("Caro");
  await startGame(host, ["Ana", "Beto", "Caro"]);
  const teamOfAna = () =>
    host.locator("#score .team").evaluateAll((teams) => teams.findIndex((t) => t.textContent.includes("Ana")));
  const before = await teamOfAna();
  await host.getByRole("button", { name: "Pasar a Ana al otro equipo" }).click();
  await expect.poll(teamOfAna).toBe(1 - before);

  await host.getByRole("button", { name: "Quitar a Caro" }).click();
  await expect(host.locator("#score")).not.toContainText("Caro");
  await expect(host.locator("#console")).toContainText("En la sala sin equipo");
  await host.getByRole("button", { name: "+ Caro" }).click();
  await expect(host.locator("#score")).toContainText("Caro");
});

test("a nadie le toca una pregunta sobre sí mismo, aunque entre con apodo", async ({ room }) => {
  const host = await room.host();
  // Datos de ejemplo: "Fercho" es apodo de Fer, y hay preguntas del equipo sobre Fer y sobre Dani.
  const players = { Fercho: await room.player("Fercho"), Dani: await room.player("Dani") };
  await startGame(host, ["Fercho", "Dani"]);
  // Cada uno elige las 4 casillas de "Datos del Equipo" o, si ya se usaron, otras.
  const cells = ["eq-10", "eq-20", "eq-30", "eq-40", "cg-10", "cg-20", "cg-30", "cg-40"];
  for (let turn = 0; turn < 8; turn++) {
    const page = await currentPage(host, players);
    const name = (await host.locator(".turn-name").textContent()).trim();
    const cell = cells[turn];
    await page.locator(`[data-pick="${cell}"]`).click();
    await expect(host.locator("#qText")).toBeVisible();
    const q = await shownQuestion(host);
    expect(isAboutName(q, name, ALIASES), `${name} recibió una pregunta sobre sí mismo: ${q.q}`).toBe(false);
    await host.getByRole("button", { name: q.oral ? "✗ Incorrecta" : "Marcar sin respuesta" }).click();
    await host.getByRole("button", { name: "Siguiente turno →" }).click();
  }
});
