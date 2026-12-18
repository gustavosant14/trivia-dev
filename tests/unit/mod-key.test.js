import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { isModeratorKey, playerUrl, sha256Hex } from "../../adapters/mod-key.js";

const hash = (s) => createHash("sha256").update(s).digest("hex");

describe("clave del link de moderador", () => {
  it("calcula el mismo SHA-256 que el build", async () => {
    assert.equal(await sha256Hex("clave-secreta"), hash("clave-secreta"));
  });
  it("solo acepta la clave correcta", async () => {
    const expected = hash("abc123");
    assert.equal(await isModeratorKey("abc123", expected), true);
    assert.equal(await isModeratorKey("abc124", expected), false);
    assert.equal(await isModeratorKey("", expected), false);
    assert.equal(await isModeratorKey(null, expected), false);
    assert.equal(await isModeratorKey("abc123", ""), false);
  });
});

describe("link para jugadores", () => {
  it("quita la clave de moderador", () => {
    assert.equal(playerUrl("https://t.app/?moderador=abc"), "https://t.app/");
  });
  it("conserva la sala", () => {
    assert.equal(playerUrl("https://t.app/?moderador=abc&sala=prueba"), "https://t.app/?sala=prueba");
  });
});
