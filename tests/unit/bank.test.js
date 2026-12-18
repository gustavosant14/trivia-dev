import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildBank, cellIds, drawQuestion, isAboutName, parseCellKey, questionView } from "../../src/core/bank.js";
import { CATS, TEAM_Q } from "../../src/data/questions.js";

const bank = buildBank(CATS, TEAM_Q);

describe("buildBank", () => {
  it("usa ids posicionales estables", () => {
    assert.equal(bank.cg10.q, CATS[0].qs[10][0].q);
    assert.equal(bank.vf42.q, CATS.find((c) => c.id === "vf").qs[40][2].q);
    assert.equal(bank.t0.q, TEAM_Q[0].q);
    assert.equal(bank.t0.cat, "eq");
  });

  it("deja fuera las pendientes sin mover los ids de las demás", () => {
    const cats = [{ id: "zz", name: "Z", qs: { 10: [{ q: "a" }, { q: "b", pending: true }, { q: "c" }] } }];
    const b = buildBank(cats, []);
    assert.deepEqual(Object.keys(b), ["zz10", "zz12"]);
  });
});

describe("isAboutName", () => {
  const q = (about) => ({ about });
  // Personas inventadas para la prueba.
  const ALIASES = { mari: ["mari", "marisol", "sol"], nico: ["nico", "nicolas", "colacho"], ines: ["ines", "inesita"] };
  it("reconoce el nombre exacto, con tildes o con apellido", () => {
    assert.ok(isAboutName(q("Inés"), "ines", ALIASES));
    assert.ok(isAboutName(q("Tomás"), "Tomás Ruiz", ALIASES));
    assert.ok(isAboutName(q("Nico"), "Nicolás", ALIASES));
  });
  it("reconoce apodos", () => {
    for (const name of ["Sol", "Marisol", "marisol", "Mari"]) assert.ok(isAboutName(q("Mari"), name, ALIASES), name);
    assert.ok(isAboutName(q("Nico"), "Colacho", ALIASES));
  });
  it("acepta varias personas en about", () => {
    assert.ok(isAboutName(q(["Inés", "Tomás"]), "Tomás", ALIASES));
    assert.ok(isAboutName(q(["Inés", "Tomás"]), "Inés", ALIASES));
  });
  it("no confunde a otras personas", () => {
    assert.ok(!isAboutName(q("Mari"), "Tomás", ALIASES));
    assert.ok(!isAboutName(q("Tomás"), "Nico", ALIASES));
    assert.ok(!isAboutName({}, "Mari", ALIASES));
    assert.ok(!isAboutName(q("Mari"), "", ALIASES));
  });
});

describe("drawQuestion", () => {
  const seq = (...values) => {
    let i = 0;
    return () => values[i++ % values.length];
  };

  it("nunca elige una pregunta sobre quien responde si hay otra", () => {
    const isSelf = (id) => id === "a" || id === "b";
    for (let i = 0; i < 200; i++) {
      assert.equal(drawQuestion(["a", "b", "c"], { isSelf }), "c");
    }
  });

  it("prefiere las no vistas en partidas anteriores", () => {
    assert.equal(drawQuestion(["a", "b"], { seen: ["a"], random: seq(0) }), "b");
  });

  it("no repite preguntas de la misma partida", () => {
    assert.equal(drawQuestion(["a", "b"], { used: ["a"] }), "b");
    assert.equal(drawQuestion(["a"], { used: ["a"] }), null);
  });

  it("usa el respaldo antes que una pregunta sobre quien responde", () => {
    const isSelf = (id) => id === "a";
    assert.equal(drawQuestion(["a"], { isSelf, wide: ["a", "z"] }), "z");
  });

  it("como último recurso usa una sobre quien responde (mejor eso que dejar la casilla vacía)", () => {
    assert.equal(drawQuestion(["a"], { isSelf: () => true }), "a");
  });
});

describe("questionView", () => {
  it("arma categoría y puntos de una casilla", () => {
    const v = questionView(bank, CATS, "cg-10", "cg10");
    assert.equal(v.cat.name, "Cultura General");
    assert.equal(v.pts, 10);
  });
  it("en la ronda relámpago vale RAPID_PTS", () => {
    const v = questionView(bank, CATS, "rx-t0", "t0");
    assert.match(v.cat.name, /relámpago/);
    assert.equal(v.pts, 10);
  });
  it("tolera un id que no existe", () => {
    assert.equal(questionView(bank, CATS, "cg-10", "nope").q, "");
  });
  it("parseCellKey separa categoría y puntos", () => {
    assert.deepEqual(parseCellKey("mu-30"), { cat: "mu", pts: 30 });
  });
  it("cellIds lista las alternativas de una casilla", () => {
    assert.ok(cellIds(bank, "cg", 10).every((id) => id.startsWith("cg1")));
  });
});
