import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { GRACE_MS, POINTS, RAPID_MAX, SECONDS } from "../../src/config.js";
import { buildBank, isAboutName } from "../../src/core/bank.js";
import {
  boardDone,
  createEngine,
  currentPlayer,
  freshGame,
  isValidState,
  rapidLeft,
  speedBonus,
  teamOf,
  upgradeState,
} from "../../src/core/game.js";
import { ALIASES, CATS, PLAYERS, TEAM_Q } from "../../src/data/questions.js";

const bank = buildBank(CATS, TEAM_Q);
// Una categoría cuyas preguntas de 40 son todas abiertas (🎤), sea cual sea el contenido.
const ORAL_CELL = `${CATS.find((c) => c.qs[40]?.length && c.qs[40].every((q) => q.oral)).id}-40`;

/** Motor con reloj falso: `clock.t` se avanza a mano. */
function setup(names = ["Ana", "Beto", "Caro", "Dani"], random = Math.random) {
  const clock = { t: 0 };
  const engine = createEngine({ bank, cats: CATS, aliases: ALIASES, now: () => clock.t, random });
  const S = freshGame([], random);
  names.forEach((n, i) => engine.addPlayer(S, n, `p${i}`));
  return { S, engine, clock };
}

/** Arma equipos fijos (sin azar) y arranca. */
function start(S, engine, A = ["p0", "p2"], B = ["p1", "p3"]) {
  S.teams = { A: [...A], B: [...B] };
  assert.ok(engine.start(S));
}

const correctChoice = (S) => bank[S.cur.qid].a;

describe("turnos", () => {
  it("alternan equipos y rotan dentro de cada equipo", () => {
    const { S, engine } = setup();
    start(S, engine);
    const order = [0, 1, 2, 3, 4, 5].map((turn) => currentPlayer(S, turn).pid);
    assert.deepEqual(order, ["p0", "p1", "p2", "p3", "p0", "p1"]);
  });

  it("no arranca sin dos equipos", () => {
    const { S, engine } = setup();
    S.teams = { A: ["p0"], B: [] };
    assert.equal(engine.start(S), false);
    assert.equal(S.phase, "lobby");
  });

  it("makeTeams reparte a todos en dos equipos parejos", () => {
    const { S, engine } = setup(["a", "b", "c", "d", "e"]);
    engine.makeTeams(S);
    assert.equal(S.teams.A.length + S.teams.B.length, 5);
    assert.ok(Math.abs(S.teams.A.length - S.teams.B.length) <= 1);
  });
});

describe("preguntas y puntaje", () => {
  let ctx;
  beforeEach(() => {
    ctx = setup();
    start(ctx.S, ctx.engine);
  });

  it("elegir casilla abre una pregunta de esa casilla", () => {
    const { S, engine } = ctx;
    assert.ok(engine.pick(S, "cg-10"));
    assert.equal(S.phase, "question");
    assert.equal(bank[S.cur.qid].cat, "cg");
    assert.equal(bank[S.cur.qid].tier, 10);
    assert.equal(S.cur.pid, "p0");
  });

  it("rechaza casillas inválidas o ya usadas", () => {
    const { S, engine } = ctx;
    assert.equal(engine.pick(S, "zz-10"), false);
    assert.equal(engine.pick(S, "cg-15"), false);
    engine.pick(S, "vf-10");
    engine.answer(S, correctChoice(S));
    engine.next(S);
    assert.equal(engine.pick(S, "vf-10"), false);
  });

  it("respuesta correcta suma puntos y bono por rapidez", () => {
    const { S, engine, clock } = ctx;
    engine.pick(S, "vf-30");
    clock.t = 2000; // 2 de 8 segundos
    engine.answer(S, correctChoice(S));
    assert.equal(S.phase, "reveal");
    assert.equal(S.cur.ok, true);
    assert.equal(S.cur.bonus, speedBonus(2000));
    assert.equal(S.cur.bonus, 8);
    assert.equal(S.scores.A, 30 + 8);
    assert.equal(S.scores.B, 0);
    assert.deepEqual(S.used["vf-30"], { team: "A", ok: true });
  });

  it("respuesta incorrecta no suma", () => {
    const { S, engine } = ctx;
    engine.pick(S, "vf-10");
    engine.answer(S, 1 - correctChoice(S));
    assert.equal(S.cur.ok, false);
    assert.equal(S.scores.A, 0);
  });

  it("se acaba el tiempo con el margen de latencia", () => {
    const { S, engine, clock } = ctx;
    engine.pick(S, "vf-10");
    clock.t = SECONDS * 1000 + GRACE_MS;
    assert.equal(engine.checkTimeout(S), false);
    clock.t += 1;
    assert.equal(engine.checkTimeout(S), true);
    assert.equal(S.cur.reason, "timeout");
    assert.equal(engine.answer(S, 0), false, "ya no se puede responder");
  });

  it("las preguntas abiertas las decide el moderador", () => {
    const { S, engine } = ctx;
    engine.pick(S, ORAL_CELL);
    assert.ok(bank[S.cur.qid].oral);
    assert.equal(engine.answer(S, 0), false);
    assert.equal(engine.checkTimeout(S), false);
    engine.judge(S, true);
    assert.equal(S.scores.A, 40);
    assert.equal(S.cur.reason, "judge");
  });

  it("ignora opciones fuera de rango", () => {
    const { S, engine } = ctx;
    engine.pick(S, "vf-10");
    assert.equal(engine.answer(S, 7), false);
    assert.equal(engine.answer(S, -1), false);
    assert.equal(S.phase, "question");
  });

  it("lleva estadísticas por jugador", () => {
    const { S, engine, clock } = ctx;
    engine.pick(S, "vf-20");
    clock.t = 1500;
    engine.answer(S, correctChoice(S));
    assert.deepEqual(S.stats.p0, { pts: 20 + speedBonus(1500), ok: 1, n: 1, best: 1500 });
  });

  it("ajustar puntos nunca deja un puntaje negativo", () => {
    const { S, engine } = ctx;
    engine.adjust(S, "B", -10);
    assert.equal(S.scores.B, 0);
    assert.equal(engine.adjust(S, "Z", 10), false);
  });
});

describe("nadie responde sobre sí mismo", () => {
  it("en 300 partidas simuladas, a nadie le toca una pregunta sobre sí mismo", () => {
    // Los asistentes del contenido más alguien que entra con un apodo de cada grupo.
    const names = [...PLAYERS, ...Object.values(ALIASES).map((list) => list.at(-1))].slice(0, 12);
    for (let game = 0; game < 300; game++) {
      const { S, engine } = setup(names);
      engine.makeTeams(S);
      engine.start(S);
      // Las 4 casillas de "Datos del Equipo", en orden al azar, cada una con quien tenga el turno.
      const cells = POINTS.map((pts) => `eq-${pts}`).sort(() => Math.random() - 0.5);
      for (const cell of cells) {
        assert.ok(engine.pick(S, cell));
        const who = S.players.find((p) => p.id === S.cur.pid).name;
        assert.ok(!isAboutName(bank[S.cur.qid], who, ALIASES), `${who} recibió ${S.cur.qid}`);
        engine.judge(S, false);
        engine.next(S);
      }
    }
  });
});

describe("ronda relámpago y final", () => {
  it("después del tablero juega hasta RAPID_MAX preguntas y termina", () => {
    const { S, engine } = setup();
    start(S, engine);
    for (const c of CATS) for (const p of POINTS) S.used[`${c.id}-${p}`] = { team: "A", ok: false };
    delete S.used["cg-10"]; // queda una sola casilla libre
    engine.pick(S, "cg-10");
    engine.judge(S, false);
    assert.ok(boardDone(S, CATS));
    const left = rapidLeft(S, bank);
    assert.equal(left, RAPID_MAX);
    engine.startRapid(S);
    let asked = 0;
    while (S.phase === "question") {
      asked++;
      assert.equal(bank[S.cur.qid].cat, "eq");
      engine.judge(S, true);
      engine.next(S);
    }
    assert.equal(asked, RAPID_MAX);
    assert.equal(S.phase, "end");
    assert.equal(S.used[`rx-${S.gameQ.at(-1)}`], undefined, "la ronda relámpago no marca casillas");
  });

  it("nueva partida conserva jugadores y preguntas vistas, y reinicia el resto", () => {
    const { S, engine } = setup();
    start(S, engine);
    engine.pick(S, "vf-10");
    engine.judge(S, true);
    const next = engine.newGame(S);
    assert.equal(next.players.length, 4);
    assert.deepEqual(next.seen, S.seen);
    assert.equal(next.phase, "lobby");
    assert.deepEqual(next.scores, { A: 0, B: 0 });
    assert.notEqual(next.gid, S.gid);
  });
});

describe("jugadores que entran tarde", () => {
  it("en la sala de espera solo se suman a la lista", () => {
    const { S, engine } = setup([]);
    assert.deepEqual(engine.join(S, "x", "Ximena"), { kind: "joined", team: null });
    assert.equal(S.players.length, 1);
  });

  it("con el juego empezado entran al equipo con menos gente", () => {
    const { S, engine } = setup(["a", "b", "c"]);
    start(S, engine, ["p0", "p2"], ["p1"]);
    assert.deepEqual(engine.join(S, "x", "Xavi"), { kind: "late", team: "B" });
    assert.ok(S.late.includes("x"));
    assert.equal(teamOf(S, "x"), "B");
  });

  it("si el nombre coincide con alguien desconectado, toma su lugar", () => {
    const { S, engine } = setup(["Ana", "Beto"]);
    start(S, engine, ["p0"], ["p1"]);
    const res = engine.join(S, "phone", "ana", () => false);
    assert.equal(res.kind, "reclaimed");
    assert.deepEqual(S.teams.A, ["phone"]);
    assert.equal(S.players.length, 2);
  });

  it("no toma el lugar de alguien que sigue conectado", () => {
    const { S, engine } = setup(["Ana", "Beto"]);
    start(S, engine, ["p0"], ["p1"]);
    const res = engine.join(S, "phone", "Ana", (pid) => pid === "p0");
    assert.equal(res.kind, "late");
    assert.equal(S.players.length, 3);
  });

  it("a quien el moderador quitó no se le vuelve a sumar solo", () => {
    const { S, engine } = setup(["a", "b"]);
    start(S, engine, ["p0"], ["p1"]);
    engine.join(S, "x", "Xavi");
    engine.removePlayer(S, "x");
    assert.equal(engine.join(S, "x", "Xavi"), null);
    assert.ok(engine.readd(S, "x", "Xavi"));
    assert.ok(teamOf(S, "x"));
  });

  it("entra con su avatar y su color", () => {
    const { S, engine } = setup([]);
    engine.join(S, "x", "Ximena", () => false, { avatar: "robot", color: "lima", name: "otro" });
    assert.deepEqual(S.players[0], { id: "x", name: "Ximena", avatar: "robot", color: "lima" });
  });

  it("descarta avatares o colores que no están en la lista", () => {
    const { S, engine } = setup([]);
    engine.join(S, "x", "Ximena", () => false, { avatar: "<script>", color: "red" });
    assert.deepEqual(S.players[0], { id: "x", name: "Ximena" });
  });

  it("al tomar el lugar de alguien cargado a mano, se queda con el avatar que eligió", () => {
    const { S, engine } = setup(["Ana", "Beto"]);
    start(S, engine, ["p0"], ["p1"]);
    engine.join(S, "phone", "Ana", () => false, { avatar: "buho", color: "rosa" });
    assert.deepEqual(S.players[0], { id: "phone", name: "Ana", avatar: "buho", color: "rosa" });
  });

  it("ignora nombres vacíos", () => {
    const { S, engine } = setup([]);
    assert.equal(engine.join(S, "x", "   "), null);
  });
});

describe("validación del estado que llega por la red", () => {
  it("acepta un estado del motor", () => {
    const { S, engine } = setup();
    start(S, engine);
    engine.pick(S, "cg-10");
    assert.ok(isValidState(JSON.parse(JSON.stringify(S))));
  });
  it("rechaza basura", () => {
    for (const bad of [null, 1, "x", {}, { v: 1, gid: "a", phase: "nope" }, { ...freshGame(), players: [{}] }]) {
      assert.equal(isValidState(bad), false);
    }
    assert.equal(isValidState({ ...freshGame(), phase: "question", cur: null }), false);
  });
  it("completa campos que no tenían versiones anteriores", () => {
    const old = freshGame();
    delete old.stats;
    delete old.late;
    assert.deepEqual(upgradeState(old).stats, {});
    assert.deepEqual(upgradeState(old).late, []);
  });
});

describe("perfil del jugador", () => {
  it("puede cambiar avatar y color en cualquier momento", () => {
    const { S, engine } = setup();
    start(S, engine);
    assert.equal(engine.updateProfile(S, "p0", { avatar: "mago", color: "azul" }), true);
    assert.equal(S.players[0].avatar, "mago");
    assert.equal(engine.updateProfile(S, "p0", { avatar: "mago", color: "azul" }), false, "sin cambios");
  });

  it("solo cambia el nombre en la sala de espera", () => {
    const { S, engine } = setup();
    assert.equal(engine.updateProfile(S, "p0", { name: "Anita" }), true);
    assert.equal(S.players[0].name, "Anita");
    assert.equal(engine.updateProfile(S, "p0", { name: "anita" }), false, "mismo nombre con otra mayúscula");
    start(S, engine);
    assert.equal(engine.updateProfile(S, "p0", { name: "Otra" }), false);
    assert.equal(S.players[0].name, "Anita");
  });

  it("ignora jugadores que no existen o datos inválidos", () => {
    const { S, engine } = setup();
    assert.equal(engine.updateProfile(S, "nadie", { avatar: "mago" }), false);
    assert.equal(engine.updateProfile(S, "p0", { avatar: "x", color: "y", name: "  " }), false);
    assert.equal(engine.updateProfile(S, "p0", null), false);
  });
});
