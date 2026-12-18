import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AVATARS, PLAYER_COLORS, cleanLook, lookOf, randomLook } from "../../src/core/look.js";

describe("avatares y colores", () => {
  it("hay unos 10 de cada uno, sin repetir", () => {
    assert.equal(AVATARS.length, 10);
    assert.equal(PLAYER_COLORS.length, 10);
    assert.equal(new Set(AVATARS.map((a) => a.id)).size, AVATARS.length);
    assert.equal(new Set(AVATARS.map((a) => a.emoji)).size, AVATARS.length);
    assert.equal(new Set(PLAYER_COLORS.map((c) => c.id)).size, PLAYER_COLORS.length);
    for (const c of PLAYER_COLORS) assert.match(c.hex, /^#[0-9a-f]{6}$/);
  });

  it("cleanLook solo deja pasar ids de las listas", () => {
    assert.deepEqual(cleanLook({ avatar: "robot", color: "coral" }), { avatar: "robot", color: "coral" });
    assert.deepEqual(cleanLook({ avatar: "<img src=x>", color: "red;background:url(x)" }), {});
    assert.deepEqual(cleanLook({ avatar: "robot", color: 3 }), { avatar: "robot" });
    assert.deepEqual(cleanLook(null), {});
    assert.deepEqual(cleanLook({ avatar: "robot", extra: "x" }), { avatar: "robot" });
  });

  it("lookOf usa lo que eligió el jugador", () => {
    const look = lookOf({ id: "p1", avatar: "ninja", color: "lima" });
    assert.equal(look.avatar.emoji, "🥷");
    assert.equal(look.color.hex, "#a3e635");
  });

  it("si no eligió (o mandó algo inválido), le da uno fijo según su id", () => {
    const a = lookOf({ id: "m123" });
    assert.deepEqual(lookOf({ id: "m123" }), a, "siempre el mismo para el mismo id");
    assert.ok(AVATARS.includes(a.avatar) && PLAYER_COLORS.includes(a.color));
    const bad = lookOf({ id: "m123", avatar: "nope", color: "#fff" });
    assert.deepEqual(bad, a);
    assert.ok(AVATARS.includes(lookOf(undefined).avatar));
  });

  it("randomLook siempre da ids válidos", () => {
    for (const r of [0, 0.5, 0.9999]) {
      const look = randomLook(() => r);
      assert.deepEqual(cleanLook(look), look);
    }
  });
});
