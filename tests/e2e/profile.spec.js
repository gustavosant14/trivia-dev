// Perfil del jugador (avatar y color) y pantallas en celulares.
import { correctOption, expect, startGame, test } from "./harness.js";

const avatarOf = (page, name) => page.locator(".person", { hasText: name }).locator(".ava");

test("cada jugador elige avatar y color, y todos lo ven", async ({ room }) => {
  const host = await room.host();
  const ana = await room.player("Ana", { avatar: "Robot", color: "Lavanda" });
  const beto = await room.player("Beto", { avatar: "Búho", color: "Lima" });

  await expect(avatarOf(host, "Ana")).toHaveText("🤖");
  await expect(avatarOf(host, "Ana")).toHaveCSS("background-color", "rgb(167, 139, 250)");
  await expect(avatarOf(beto, "Ana")).toHaveText("🤖");
  await expect(ana.locator(".me-card .ava")).toHaveText("🤖");

  await startGame(host, ["Ana", "Beto"]);
  await expect(beto.locator("#score .chip", { hasText: "Ana" }).locator(".ava")).toHaveText("🤖");
  await expect(host.locator("#score .chip", { hasText: "Beto" }).locator(".ava")).toHaveText("🦉");
  // El jugador de turno aparece con su avatar en grande.
  const turnName = (await host.locator(".turn-name").textContent()).trim();
  await expect(host.locator(".turn-id .ava")).toHaveText(turnName === "Ana" ? "🤖" : "🦉");
});

test("el formulario muestra la vista previa y pide el nombre", async ({ room }) => {
  await room.host();
  const page = await room.visitor();
  await page.getByLabel("Unicornio", { exact: true }).check();
  await page.getByLabel("Coral", { exact: true }).check();
  await expect(page.locator("#previewAva")).toHaveText("🦄");
  await expect(page.locator("#previewAva")).toHaveCSS("background-color", "rgb(255, 107, 107)");

  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toHaveText("Escribe tu nombre para entrar.");
  await expect(page.locator("#joinForm")).toBeVisible();

  await page.getByLabel("Tu nombre").fill("Caro");
  await expect(page.locator("#previewName")).toHaveText("Caro");
  await page.getByLabel("Tu nombre").press("Enter");
  await expect(page.locator(".me-card")).toContainText("Caro");
  await expect(page.locator(".me-card .ava")).toHaveText("🦄");
});

test("en la sala de espera se puede cambiar el avatar", async ({ room }) => {
  const host = await room.host();
  const ana = await room.player("Ana", { avatar: "Robot", color: "Lavanda" });
  await expect(avatarOf(host, "Ana")).toHaveText("🤖");

  await ana.getByRole("button", { name: "Cambiar avatar" }).click();
  await expect(ana.getByLabel("Tu nombre")).toHaveValue("Ana");
  await ana.getByLabel("Ninja", { exact: true }).check();
  await ana.getByRole("button", { name: "Cancelar" }).click();
  await expect(ana.locator(".me-card .ava")).toHaveText("🤖");

  await ana.getByRole("button", { name: "Cambiar avatar" }).click();
  await ana.getByLabel("Ninja", { exact: true }).check();
  await ana.getByLabel("Rosa", { exact: true }).check();
  await ana.getByRole("button", { name: "Guardar" }).click();
  await expect(avatarOf(host, "Ana")).toHaveText("🥷");
  await expect(avatarOf(host, "Ana")).toHaveCSS("background-color", "rgb(244, 114, 182)");

  // Al recargar conserva lo que eligió.
  await ana.reload();
  await expect(ana.locator(".me-card .ava")).toHaveText("🥷");
});

test("en un celular de 360 px ninguna pantalla se sale de ancho", async ({ room }) => {
  const host = await room.host();
  const phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };
  const noSideScroll = async (page, screen) =>
    expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), { message: screen })
      .toBeLessThanOrEqual(0);

  const visitor = await room.visitor(phone);
  await noSideScroll(visitor, "formulario de entrada");
  const ana = await room.player("Ana María Restrepo", phone);
  await room.player("Valentina Gómez");
  await noSideScroll(ana, "sala de espera");
  await startGame(host, ["Ana María Restrepo", "Valentina Gómez"]);
  await noSideScroll(ana, "tablero");
  await host.locator('[data-pick="vf-40"]').click();
  await expect(ana.locator("#qText")).toBeVisible();
  await noSideScroll(ana, "pregunta");
  await host
    .locator(".opt", { hasText: await correctOption(host) })
    .first()
    .click();
  await expect(ana.locator(".result")).toBeVisible();
  await noSideScroll(ana, "resultado");
  await host.locator("#finish").click();
  await host.locator("#finish").click();
  await expect(ana.locator(".winner")).toBeVisible();
  await noSideScroll(ana, "final");
});
