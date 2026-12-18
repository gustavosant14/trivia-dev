// Estado de la partida y reglas del juego (motor del moderador).
//
// El moderador es la única fuente de verdad: aplica las acciones con este motor y reparte el
// estado completo a los jugadores. Aquí no hay DOM ni red, así que todo se prueba con `node --test`.
//
// Convención: cada acción recibe el estado `S`, lo modifica y devuelve `true` si cambió algo
// (así quien la llama sabe si tiene que repartir el estado nuevo).
import { GRACE_MS, POINTS, RAPID_MAX, SECONDS, SPEED_MAX } from "../config.js";
import {
  RAPID_KEY,
  TEAM_CAT,
  cellIds,
  drawQuestion,
  isAboutName,
  parseCellKey,
  questionView,
  teamIds,
} from "./bank.js";
import { cleanLook } from "./look.js";
import { cleanName, norm } from "./text.js";

export const PHASES = ["lobby", "board", "question", "reveal", "end"];
export const TEAMS = ["A", "B"];

/**
 * @typedef {{ id: string, name: string, avatar?: string, color?: string }} Player
 *   `avatar` y `color` son ids de core/look.js; si faltan se muestran unos por defecto.
 * @typedef {{ key: string, qid: string, turn: number, team: "A"|"B", pid: string|null,
 *             choice: number|null, ok: boolean|null, reason: string|null, bonus?: number, ms?: number }} Current
 * @typedef {{ pts: number, ok: number, n: number, best: number|null }} PlayerStats
 * @typedef {{
 *   v: number, gid: string, phase: string, mode: "board"|"rapid",
 *   players: Player[], teams: { A: string[], B: string[] }, turn: number,
 *   used: Record<string, { team: "A"|"B", ok: boolean }>, gameQ: string[], seen: string[],
 *   rapidCount: number, late: string[], kicked: string[], stats: Record<string, PlayerStats>,
 *   cur: Current|null, scores: { A: number, B: number }
 * }} GameState
 */

const randomId = (random, len = 6) => {
  let s = "";
  while (s.length < len) s += Math.floor(random() * 36).toString(36);
  return s;
};

/** Partida nueva. `players` se conserva para "Nueva partida con los mismos jugadores". */
export function freshGame(players = [], random = Math.random) {
  return {
    v: 0,
    gid: randomId(random),
    phase: "lobby",
    mode: "board",
    players,
    teams: { A: [], B: [] },
    turn: 0,
    used: {},
    gameQ: [],
    seen: [],
    rapidCount: 0,
    late: [],
    kicked: [],
    stats: {},
    cur: null,
    scores: { A: 0, B: 0 },
  };
}

// ───────── Lecturas ─────────

export const teamForTurn = (turn) => (turn % 2 === 0 ? "A" : "B");
export const otherTeam = (team) => (team === "A" ? "B" : "A");
export const findPlayer = (S, pid) => S.players.find((p) => p.id === pid);
export const playerName = (S, pid) => (findPlayer(S, pid) || {}).name || "—";
export const teamOf = (S, pid) => (S.teams.A.includes(pid) ? "A" : S.teams.B.includes(pid) ? "B" : null);
export const teamsReady = (S) => S.teams.A.length > 0 && S.teams.B.length > 0;

/** A quién le toca: los equipos se alternan y dentro de cada equipo rota el orden. */
export function currentPlayer(S, turn = S.turn) {
  const team = teamForTurn(turn);
  const list = S.teams[team];
  if (!list.length) return { team, pid: null };
  return { team, pid: list[Math.floor(turn / 2) % list.length] };
}

export const boardDone = (S, cats) => cats.every((c) => POINTS.every((p) => S.used[`${c.id}-${p}`]));

/** Preguntas del equipo que todavía no salieron (ni en esta partida ni en las anteriores). */
export const freshTeamIds = (S, bank) => teamIds(bank).filter((id) => !S.gameQ.includes(id) && !S.seen.includes(id));

/** Cuántas preguntas quedan para la ronda relámpago. */
export const rapidLeft = (S, bank) => Math.max(0, Math.min(RAPID_MAX - S.rapidCount, freshTeamIds(S, bank).length));

/** Puntos que suma una respuesta correcta según cuánto tardó (bono por rapidez). */
export const speedBonus = (elapsedMs) =>
  Math.round(SPEED_MAX * Math.max(0, Math.min(1, 1 - elapsedMs / (SECONDS * 1000))));

/**
 * Valida un estado que llega por la red antes de usarlo.
 * Solo revisa la forma (no confía en el contenido para nada sensible: todo se escapa al mostrarlo).
 */
export function isValidState(st) {
  if (!st || typeof st !== "object") return false;
  if (typeof st.v !== "number" || typeof st.gid !== "string" || !PHASES.includes(st.phase)) return false;
  if (
    !Array.isArray(st.players) ||
    !st.players.every((p) => p && typeof p.id === "string" && typeof p.name === "string")
  )
    return false;
  if (!st.teams || !Array.isArray(st.teams.A) || !Array.isArray(st.teams.B)) return false;
  if (!st.scores || typeof st.scores.A !== "number" || typeof st.scores.B !== "number") return false;
  if (typeof st.turn !== "number" || !st.used || typeof st.used !== "object") return false;
  if ((st.phase === "question" || st.phase === "reveal") && (!st.cur || typeof st.cur.qid !== "string")) return false;
  return true;
}

/** Completa campos que estados guardados por versiones anteriores no tenían. */
export function upgradeState(st) {
  return { ...freshGame([]), ...st, stats: st.stats || {}, late: st.late || [], kicked: st.kicked || [] };
}

// ───────── Motor (acciones del moderador) ─────────

/**
 * @param {{ bank: object, cats: object[], aliases?: object, now?: () => number, random?: () => number }} deps
 */
export function createEngine({ bank, cats, aliases = {}, now = () => performance.now(), random = Math.random }) {
  let questionStartedAt = 0;

  const isAbout = (S, pid) => (qid) => isAboutName(bank[qid], playerName(S, pid), aliases);
  const markUsed = (S, qid) => {
    S.gameQ = [...S.gameQ, qid];
    if (!S.seen.includes(qid)) S.seen = [...S.seen, qid];
  };
  const openQuestion = (S, key, qid, { team, pid }) => {
    markUsed(S, qid);
    S.cur = { key, qid, turn: S.turn, team, pid, choice: null, ok: null, reason: null };
    S.phase = "question";
    questionStartedAt = now();
  };
  const view = (S) => questionView(bank, cats, S.cur.key, S.cur.qid);

  // Ronda relámpago: preguntas del equipo que sobraron, sin tablero, una tras otra.
  const drawRapid = (S) => {
    S.mode = "rapid";
    const turn = currentPlayer(S);
    const qid =
      rapidLeft(S, bank) > 0 ? drawQuestion(freshTeamIds(S, bank), { isSelf: isAbout(S, turn.pid), random }) : null;
    if (qid === null) {
      S.phase = "end";
      S.cur = null;
      return true;
    }
    S.rapidCount += 1;
    openQuestion(S, `${RAPID_KEY}-${qid}`, qid, turn);
    return true;
  };

  const engine = {
    /** Momento (según `now`) en que empezó la pregunta actual. */
    get questionStartedAt() {
      return questionStartedAt;
    },
    /** Reinicia el reloj de la pregunta (p. ej. cuando el moderador recarga la página). */
    restartClock() {
      questionStartedAt = now();
    },
    elapsedMs() {
      return now() - questionStartedAt;
    },

    // ── Sala de espera ──
    addPlayer(S, name, id, look) {
      name = cleanName(name);
      if (!name) return false;
      id = id || `m${randomId(random)}`;
      if (S.players.some((p) => p.id === id)) return false;
      S.players.push({ id, name, ...cleanLook(look) });
      return true;
    },
    /** Agrega a mano los nombres que falten de una lista. */
    addDefaultPlayers(S, names) {
      let changed = false;
      for (const n of names)
        if (!S.players.some((p) => norm(p.name) === norm(n))) changed = engine.addPlayer(S, n) || changed;
      return changed;
    },
    removePlayer(S, id) {
      if (!S.players.some((p) => p.id === id)) return false;
      S.players = S.players.filter((p) => p.id !== id);
      S.teams.A = S.teams.A.filter((x) => x !== id);
      S.teams.B = S.teams.B.filter((x) => x !== id);
      S.late = S.late.filter((x) => x !== id);
      if (!S.kicked.includes(id)) S.kicked = [...S.kicked, id];
      return true;
    },
    /** Devuelve a la partida a alguien que se quitó por error. */
    readd(S, pid, name, isOnline = () => false, look) {
      S.kicked = S.kicked.filter((x) => x !== pid);
      return engine.join(S, pid, name, isOnline, look) !== null;
    },
    /**
     * Un jugador cambió su avatar o su color (en cualquier momento) o su nombre (solo en la sala
     * de espera: a mitad del juego confundiría a todos y a la regla de "sobre sí mismo").
     */
    updateProfile(S, pid, profile) {
      const p = findPlayer(S, pid);
      if (!p || !profile) return false;
      let changed = false;
      for (const [k, v] of Object.entries(cleanLook(profile))) {
        if (p[k] !== v) {
          p[k] = v;
          changed = true;
        }
      }
      const name = cleanName(profile.name);
      if (S.phase === "lobby" && name && norm(name) !== norm(p.name)) {
        p.name = name;
        changed = true;
      }
      return changed;
    },
    makeTeams(S) {
      if (S.players.length < 2) return false;
      const ids = S.players.map((p) => p.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      S.teams = { A: ids.filter((_, i) => i % 2 === 0), B: ids.filter((_, i) => i % 2 === 1) };
      return true;
    },
    swap(S, id) {
      const t = teamOf(S, id);
      if (!t) return false;
      S.teams[t] = S.teams[t].filter((x) => x !== id);
      S.teams[otherTeam(t)].push(id);
      return true;
    },
    start(S) {
      if (S.phase !== "lobby" || !teamsReady(S)) return false;
      S.phase = "board";
      S.turn = 0;
      return true;
    },

    /**
     * Alguien conectado quiere jugar.
     * - Si su nombre coincide con un jugador que no está conectado (lo cargaron a mano o entró
     *   desde otro dispositivo), toma ese lugar: mismo equipo, mismos turnos.
     * - Si ya hay equipos, entra al que tiene menos gente (aunque el juego haya empezado).
     * Devuelve qué pasó, o null si no cambió nada.
     * @returns {null | { kind: "joined"|"late"|"reclaimed", team: "A"|"B"|null }}
     */
    join(S, pid, name, isOnline = () => false, look) {
      name = cleanName(name);
      if (!name || S.players.some((p) => p.id === pid) || S.kicked.includes(pid)) return null;
      const twin = S.players.find((p) => norm(p.name) === norm(name) && !isOnline(p.id));
      if (twin) {
        const old = twin.id;
        twin.id = pid;
        Object.assign(twin, cleanLook(look));
        for (const t of ["A", "B"]) S.teams[t] = S.teams[t].map((x) => (x === old ? pid : x));
        if (S.cur && S.cur.pid === old) S.cur.pid = pid;
        if (S.stats[old]) {
          S.stats[pid] = S.stats[old];
          delete S.stats[old];
        }
        return { kind: "reclaimed", team: teamOf(S, pid) };
      }
      S.players.push({ id: pid, name, ...cleanLook(look) });
      if (!S.teams.A.length && !S.teams.B.length) return { kind: "joined", team: null };
      const team = S.teams.A.length <= S.teams.B.length ? "A" : "B";
      S.teams[team].push(pid);
      if (S.phase === "lobby") return { kind: "joined", team };
      S.late = [...S.late, pid];
      return { kind: "late", team };
    },

    // ── Juego ──
    /** El jugador de turno elige una casilla del tablero. */
    pick(S, key) {
      if (S.phase !== "board" || S.used[key]) return false;
      const { cat, pts } = parseCellKey(key);
      if (!cats.some((c) => c.id === cat) || !POINTS.includes(pts)) return false;
      const turn = currentPlayer(S);
      // En "Datos del Equipo", si en ese nivel solo quedan preguntas sobre quien responde, se usa otra del equipo.
      const wide = cat === TEAM_CAT ? teamIds(bank) : [];
      const qid = drawQuestion(cellIds(bank, cat, pts), {
        used: S.gameQ,
        seen: S.seen,
        isSelf: isAbout(S, turn.pid),
        wide,
        random,
      });
      if (qid === null) return false;
      openQuestion(S, key, qid, turn);
      return true;
    },
    /** Respuesta de opción múltiple. Suma bono por rapidez si es correcta. */
    answer(S, choice) {
      if (S.phase !== "question" || S.cur.choice !== null) return false;
      const q = view(S);
      if (q.oral || !Number.isInteger(choice) || choice < 0 || choice >= q.opts.length) return false;
      const ms = Math.max(0, engine.elapsedMs());
      if (ms > SECONDS * 1000 + GRACE_MS) return false;
      const ok = choice === q.a;
      S.cur.choice = choice;
      S.cur.ms = Math.round(ms);
      S.cur.bonus = ok ? speedBonus(ms) : 0;
      return engine.resolve(S, ok, "answer");
    },
    /** El moderador marca una respuesta en voz alta (✓ / ✗). */
    judge(S, ok) {
      if (S.phase !== "question") return false;
      const reason = ok || view(S).oral ? "judge" : "timeout";
      return engine.resolve(S, ok, reason);
    },
    resolve(S, ok, reason) {
      if (S.phase !== "question") return false;
      const c = S.cur;
      const q = view(S);
      c.ok = ok;
      c.reason = reason;
      if (!c.key.startsWith(`${RAPID_KEY}-`)) S.used[c.key] = { team: c.team, ok };
      const gained = ok ? q.pts + (c.bonus || 0) : 0;
      S.scores[c.team] += gained;
      if (c.pid) {
        const st = (S.stats[c.pid] = S.stats[c.pid] || { pts: 0, ok: 0, n: 0, best: null });
        st.n += 1;
        if (ok) {
          st.ok += 1;
          st.pts += gained;
          if (typeof c.ms === "number" && (st.best === null || c.ms < st.best)) st.best = c.ms;
        }
      }
      S.phase = "reveal";
      return true;
    },
    /** Se acabó el tiempo de una pregunta de opción múltiple sin respuesta. */
    checkTimeout(S) {
      if (S.phase !== "question" || S.cur.choice !== null || view(S).oral) return false;
      if (engine.elapsedMs() <= SECONDS * 1000 + GRACE_MS) return false;
      return engine.resolve(S, false, "timeout");
    },
    next(S) {
      if (S.phase !== "reveal") return false;
      S.turn += 1;
      S.cur = null;
      if (S.mode === "rapid") return drawRapid(S);
      S.phase = boardDone(S, cats) ? "end" : "board";
      return true;
    },
    startRapid(S) {
      if (S.phase !== "reveal" || !boardDone(S, cats)) return false;
      S.turn += 1;
      S.cur = null;
      return drawRapid(S);
    },
    skipTurn(S) {
      if (S.phase !== "board") return false;
      S.turn += 1;
      return true;
    },
    adjust(S, team, delta) {
      if (!TEAMS.includes(team) || !Number.isFinite(delta)) return false;
      S.scores[team] = Math.max(0, S.scores[team] + delta);
      return true;
    },
    finish(S) {
      if (S.phase === "lobby" || S.phase === "end") return false;
      S.phase = "end";
      return true;
    },
    /** Partida nueva con los mismos jugadores. Recuerda qué preguntas ya salieron para no repetirlas. */
    newGame(S) {
      const next = freshGame(S.players, random);
      next.v = S.v;
      next.seen = S.seen;
      next.kicked = S.kicked;
      return next;
    },
    resetBank(S) {
      if (!S.seen.length) return false;
      S.seen = [];
      return true;
    },
  };
  return engine;
}
