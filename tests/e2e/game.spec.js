// Partidas completas con un moderador y varios jugadores en pantallas separadas.
import { correctOption, currentPage, expect, shownQuestion, startGame, test, wrongOption } from "./harness.js";

test("partida en vivo: unirse, elegir casilla, responder y ver el mismo puntaje en todas las pantallas", async ({
  room,
}) => {
  const host = await room.host();
  const players = { Ana: await room.player("Ana"), Beto: await room.player("Beto") };
  await expect(host.locator("#conn")).toContainText("2 jugadores conectados");

  await startGame(host, ["Ana", "Beto"]);
  const first = await currentPage(host, players);
  const other = first === players.Ana ? players.Beto : players.Ana;

  // Los jugadores no ven la consola del moderador.
  for (const page of Object.values(players)) await expect(page.locator("#console")).toBeHidden();

  // Quien no tiene el turno no puede elegir casilla.
  await expect(other.locator('[data-pick="vf-10"]')).toBeDisabled();
  await expect(other.locator(".yours")).toHaveCount(0);

  await first.locator('[data-pick="vf-10"]').click();
  const question = await first.locator("#qText").textContent();
  for (const page of [host, other]) await expect(page.locator("#qText")).toHaveText(question);

  // La consola del moderador esconde la respuesta hasta que la pide.
  await expect(host.locator(".secret")).toHaveText("•");
  await host.getByRole("button", { name: "👁 Ver respuesta" }).click();
  await expect(host.locator(".secret")).toHaveText(/^[AB]$/);

  // Solo quien tiene el turno ve las opciones activas.
  await expect(other.locator(".opt").first()).toBeDisabled();
  await first.getByRole("button", { name: await correctOption(first) }).click();

  for (const page of [host, first, other]) await expect(page.locator(".result.ok")).toContainText("¡Correcto!");
  const gained = Number((await host.locator(".result.ok").textContent()).match(/\+(\d+)/)[1]);
  expect(gained).toBeGreaterThanOrEqual(10);
  expect(gained).toBeLessThanOrEqual(20);
  const scores = () => host.locator(".team-pts").allTextContents();
  await expect.poll(scores).toContain(String(gained));
  for (const page of [first, other])
    await expect.poll(() => page.locator(".team-pts").allTextContents()).toEqual(await scores());

  // Enter (atajo del moderador) pasa al siguiente turno: le toca al otro equipo.
  await host.keyboard.press("Enter");
  await expect(other.locator(".yours")).toBeVisible();
  await expect(host.locator('[data-pick="vf-10"]')).toBeDisabled();
});

test("respuesta incorrecta: no suma y muestra la respuesta correcta", async ({ room }) => {
  const host = await room.host();
  const players = { Ana: await room.player("Ana"), Beto: await room.player("Beto") };
  await startGame(host, ["Ana", "Beto"]);
  const first = await currentPage(host, players);
  await first.locator('[data-pick="cg-20"]').click();
  await first.getByRole("button", { name: await wrongOption(first) }).click();
  await expect(host.locator(".result.bad")).toContainText("Incorrecto");
  await expect(host.locator(".result.bad")).toContainText(`La respuesta era`);
  await expect(host.locator(".opt.right")).toHaveCount(1);
  await expect.poll(() => host.locator(".team-pts").allTextContents()).toEqual(["0", "0"]);
});

test("pregunta abierta 🎤: el moderador decide con ✓ / ✗", async ({ room }) => {
  const host = await room.host();
  const players = { Ana: await room.player("Ana"), Beto: await room.player("Beto") };
  await startGame(host, ["Ana", "Beto"]);
  const first = await currentPage(host, players);
  await first.locator('[data-pick="dv-40"]').click(); // en «Mundo Dev» (contenido de ejemplo) las de 40 son abiertas
  await expect(first.locator(".oral")).toContainText("🎤");
  await expect(host.locator(".secret")).toHaveText("••••••");
  await host.getByRole("button", { name: "✓ Correcta" }).click();
  await expect(first.locator(".result.ok")).toContainText("+40");
  await expect(first.locator(".oral")).toContainText((await shownQuestion(host)).ans);
});

test("si nadie responde, se acaba el tiempo", async ({ room }) => {
  const host = await room.host();
  const players = { Ana: await room.player("Ana"), Beto: await room.player("Beto") };
  await startGame(host, ["Ana", "Beto"]);
  const first = await currentPage(host, players);
  await first.locator('[data-pick="vf-20"]').click();
  await expect(first.locator("#timer")).toBeVisible();
  await expect(first.locator(".result.bad")).toContainText("Se acabó el tiempo", { timeout: 15_000 });
  await expect(first.locator(".opt").first()).toBeDisabled();
});

test("el jugador de turno puede responder con el teclado", async ({ room }) => {
  const host = await room.host();
  const players = { Ana: await room.player("Ana"), Beto: await room.player("Beto") };
  await startGame(host, ["Ana", "Beto"]);
  const first = await currentPage(host, players);
  await first.locator('[data-pick="vf-10"]').click();
  const q = await shownQuestion(first);
  await first.keyboard.press(String(q.a + 1));
  await expect(host.locator(".result.ok")).toBeVisible();
});
