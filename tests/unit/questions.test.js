// Revisa el banco de preguntas: formato correcto y suficientes alternativas para varias partidas.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POINTS } from "../../src/config.js";
import { TEAM_CAT, buildBank, cellIds } from "../../src/core/bank.js";
import { CATS, TEAM_Q } from "../../src/data/questions.js";

const bank = buildBank(CATS, TEAM_Q);
const all = [...CATS.flatMap((c) => Object.values(c.qs).flat()), ...TEAM_Q];

describe("banco de preguntas", () => {
  it("cada pregunta tiene texto y una respuesta válida", () => {
    for (const q of all) {
      assert.ok(q.q && q.q.trim(), "pregunta sin texto");
      if (q.oral) {
        assert.ok(typeof q.ans === "string" && q.ans.trim(), `pregunta abierta sin respuesta: ${q.q}`);
      } else {
        assert.ok(Array.isArray(q.opts) && q.opts.length >= 2 && q.opts.length <= 4, `opciones inválidas: ${q.q}`);
        assert.ok(
          Number.isInteger(q.a) && q.a >= 0 && q.a < q.opts.length,
          `índice de respuesta fuera de rango: ${q.q}`,
        );
        assert.equal(new Set(q.opts).size, q.opts.length, `opciones repetidas: ${q.q}`);
      }
    }
  });

  it("cada categoría tiene ícono y nombre corto para el tablero en celulares", () => {
    for (const c of CATS) {
      assert.ok(c.icon, `${c.name} sin ícono`);
      assert.ok(c.short && c.short.length <= 8, `${c.name}: nombre corto vacío o muy largo`);
    }
  });

  it("no hay preguntas repetidas", () => {
    const texts = all.map((q) => q.q.trim().toLowerCase());
    const dupes = texts.filter((t, i) => texts.indexOf(t) !== i);
    assert.deepEqual(dupes, []);
  });

  it("cada casilla del tablero tiene al menos 3 alternativas (para jugar 3 partidas sin repetir)", () => {
    for (const c of CATS.filter((c) => c.id !== TEAM_CAT)) {
      for (const p of POINTS) {
        assert.ok(cellIds(bank, c.id, p).length >= 3, `${c.name} ${p}: solo ${cellIds(bank, c.id, p).length}`);
      }
    }
  });

  it("las preguntas del equipo dicen de quién tratan y tienen un nivel válido", () => {
    for (const q of TEAM_Q) {
      assert.ok(
        [].concat(q.about).every((a) => typeof a === "string" && a),
        `sin about: ${q.q}`,
      );
      assert.ok(POINTS.includes(q.tier), `tier inválido: ${q.q}`);
    }
    for (const p of POINTS) assert.ok(cellIds(bank, TEAM_CAT, p).length >= 1, `no hay preguntas del equipo de ${p}`);
  });

  it("las preguntas pendientes no entran al juego", () => {
    const pending = all.filter((q) => q.pending);
    for (const q of pending) assert.ok(!Object.values(bank).some((b) => b.q === q.q), `pendiente en el banco: ${q.q}`);
  });
});
