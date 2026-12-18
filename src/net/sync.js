// Sincronización entre el moderador y los jugadores.
//
// Protocolo (sobre la "sala" que da la plataforma: claude.ai o el adaptador de Supabase):
//   - Presencia: cada jugador publica { role: "player", pid, name, avatar, color, spectator }. Con
//     eso el moderador arma la lista de conectados, suma a quien llega y actualiza su perfil.
//   - Mensaje "state": el moderador manda el estado completo después de cada cambio y lo repite
//     cada HEARTBEAT_MS por si alguno se pierde. Los jugadores solo aceptan versiones más nuevas.
//   - Mensaje "act": un jugador pide elegir casilla o responder. Lo reenvía cada ACTION_RETRY_MS
//     hasta ver en el estado que el moderador lo aplicó; el moderador descarta duplicados por `n`.
// El moderador valida todo lo que llega: solo actúa quien tiene el turno y en la fase correcta.
import { ACTION_MAX_RETRIES, ACTION_RETRY_MS, HEARTBEAT_MS, TEAM_NAMES } from "../config.js";
import { app, engine } from "../app.js";
import { currentPlayer, findPlayer, isValidState, upgradeState } from "../core/game.js";
import { cleanLook, lookOf } from "../core/look.js";
import { cleanName } from "../core/text.js";

const STATE_DOC = "game/state";
const handled = new Set();
let writeChain = Promise.resolve();
let actSeq = 0;

// ───────── Moderador ─────────

/** Publica el estado actual: pantalla propia, jugadores y copia guardada para recargar. */
export function commit() {
  app.S.v += 1;
  app.render();
  if (app.room) {
    app.room.presence({ role: "host", state: app.S }).catch(() => {});
    app.room.emit("state", app.S).catch(() => {});
  }
  if (app.db) {
    const snapshot = JSON.parse(JSON.stringify(app.S));
    writeChain = writeChain.then(() => app.db.doc(STATE_DOC).set(snapshot)).catch(() => {});
  }
}

/** Ejecuta una acción del motor sobre la partida y la publica si cambió algo. */
export function host(action, ...args) {
  if (!app.isHost) return false;
  const changed = engine[action](app.S, ...args);
  if (changed) commit();
  return changed;
}

/** Partida nueva con los mismos jugadores (reemplaza el estado completo). */
export function hostNewGame() {
  if (!app.isHost) return;
  app.S = engine.newGame(app.S);
  commit();
}

const isOnline = (pid) => !!(app.roster[pid] && app.roster[pid].online);

/** Suma a la partida a quien esté conectado y todavía no juegue, y actualiza los perfiles. */
export function syncRoster() {
  if (!app.isHost) return false;
  let changed = false;
  for (const [pid, r] of Object.entries(app.roster)) {
    if (!r.online || r.spectator) continue;
    if (findPlayer(app.S, pid)) {
      changed = engine.updateProfile(app.S, pid, r) || changed;
      continue;
    }
    const result = engine.join(app.S, pid, r.name, isOnline, r);
    if (!result) continue;
    changed = true;
    const who = `${lookOf({ id: pid, ...r }).avatar.emoji} ${r.name}`;
    if (result.kind === "late") app.notify(`${who} entró y juega con ${TEAM_NAMES[result.team]}.`);
    if (result.kind === "reclaimed" && app.S.phase !== "lobby") app.notify(`${who} se reconectó.`);
  }
  if (changed) commit();
  return changed;
}

/** Devuelve a la partida a alguien que el moderador quitó por error. */
export function hostReadd(pid) {
  const r = app.roster[pid];
  if (!r) return;
  if (engine.readd(app.S, pid, r.name, isOnline, r)) commit();
}

const CELL_KEY = /^[a-z]{2}-\d{2}$/;

/** Aplica una acción que pidió un jugador, si le corresponde. */
export function handleAction(pid, a) {
  if (!app.isHost || !a || typeof a.n !== "number") return;
  const id = `${pid}:${a.n}`;
  if (handled.has(id)) return;
  handled.add(id);
  const { S } = app;
  if (a.turn !== S.turn || currentPlayer(S).pid !== pid) return;
  if (a.type === "pick" && typeof a.key === "string" && CELL_KEY.test(a.key)) host("pick", a.key);
  if (a.type === "answer" && Number.isInteger(a.choice)) host("answer", a.choice);
}

// ───────── Jugador ─────────

/** Publica mi presencia en la sala (nombre, avatar, color y si solo miro). */
export function playerPresence() {
  const { room, isHost, me } = app;
  if (!room || isHost || !me.name) return;
  const { pid, name, avatar, color, spectator } = me;
  room.presence({ role: "player", pid, name, avatar, color, spectator: !!spectator }).catch(() => {});
}

/** Acepta un estado del moderador si es válido y más nuevo que el que tengo. */
export function applyState(st) {
  if (!isValidState(st)) return;
  app.lastStateAt = performance.now();
  const { S } = app;
  if (st.gid === S.gid && !(st.v > S.v)) {
    app.render(); // nada nuevo, pero el aviso de "Reconectando…" puede tener que irse
    return;
  }
  app.S = upgradeState(st);
  app.render();
}

/**
 * Pide al moderador elegir casilla o responder. Si el mensaje se pierde, se reenvía hasta que
 * el estado muestre que llegó (o se pase el turno).
 */
export function sendAction(a) {
  if (app.isHost) {
    if (a.type === "pick") host("pick", a.key);
    else host("answer", a.choice);
    return;
  }
  const full = { ...a, turn: app.S.turn, n: Date.now() * 1000 + (++actSeq % 1000) };
  const landed = () => {
    const { S } = app;
    if (S.turn !== full.turn) return true;
    if (full.type === "pick") return S.phase !== "board";
    return S.phase !== "question" || (S.cur && S.cur.choice !== null);
  };
  let tries = 0;
  const send = () => {
    if (landed() || tries++ > ACTION_MAX_RETRIES) return;
    app.room?.emit("act", { pid: app.me.pid, act: full }).catch(() => {});
    setTimeout(send, ACTION_RETRY_MS);
  };
  send();
}

/** Entrar a la sala (o actualizar mi perfil) con nombre, avatar y color, o solo mirar. */
export function joinAs(name, spectator = false, look = {}) {
  const clean = spectator ? "Espectador" : cleanName(name);
  if (!clean) return false;
  const first = !app.me.name;
  Object.assign(app.me, { name: clean, spectator }, cleanLook(look));
  if (first) app.joinedAt = performance.now();
  playerPresence();
  return true;
}

// ───────── Presencia ─────────

function onPeers(change) {
  const roster = {};
  let hostState = null;
  for (const peer of change.peers || []) {
    const pr = peer.presence || {};
    if (pr.role === "host" && pr.state && !peer.isMe && (!hostState || pr.state.v > hostState.v)) hostState = pr.state;
    if (pr.role === "player" && typeof pr.pid === "string" && typeof pr.name === "string") {
      roster[pr.pid] = { name: cleanName(pr.name), online: true, spectator: !!pr.spectator, ...cleanLook(pr) };
    }
  }
  app.roster = roster;
  if (app.isHost && syncRoster()) return;
  if (!app.isHost && hostState) applyState(hostState);
  else app.render();
}

// ───────── Conexión ─────────

/**
 * Se conecta a la plataforma: sala en vivo, base de datos del moderador y quién es el dueño.
 * Sin `window.claude` (abrir el HTML suelto) el juego queda en modo pantalla única.
 */
export async function connect() {
  const platform = window.claude;
  const use = (name) => (platform?.use ? platform.use(name).catch(() => null) : Promise.resolve(null));
  const [room, db, user] = await Promise.all([use("room"), use("db"), use("user")]);
  const owner = user ? await user.isOwner().catch(() => false) : false;

  app.room = room;
  app.db = db;
  app.isHost = owner || !platform?.use;
  app.joinUrl = typeof platform?.joinUrl === "function" ? platform.joinUrl() : null;
  if (!room) {
    app.roomFailed = true;
    if (app.isHost) app.localMode = true;
  }

  if (db) await restoreSavedGame(db);
  app.ready = true;

  if (room) {
    room.onPeers(onPeers, () => {});
    if (app.isHost) startHostLoops(room);
    else {
      room.on("state", (m) => applyState(m.data));
      if (app.me.name) app.joinedAt = performance.now();
      playerPresence();
    }
  }
  if (app.isHost) setInterval(() => host("checkTimeout"), 250);
  else setInterval(() => app.render(), 1000); // aviso de reconexión
  app.render();
}

/** Si el moderador recarga la página, recupera la partida donde iba. */
async function restoreSavedGame(db) {
  try {
    const snap = await db.doc(STATE_DOC).get();
    if (snap.exists) {
      const st = snap.data();
      if (isValidState(st)) app.S = upgradeState(JSON.parse(JSON.stringify(st)));
    }
  } catch {
    // Sin copia guardada: se empieza de cero.
  }
  if (!app.isHost) {
    db.doc(STATE_DOC).onSnapshot(
      (s) => s.exists && applyState(s.data()),
      () => {},
    );
  }
  if (app.isHost && app.S.phase === "question") engine.restartClock();
}

function startHostLoops(room) {
  room.presence({ role: "host", state: app.S }).catch(() => {});
  room.on("act", (m) => {
    const d = m.data;
    if (d && typeof d.pid === "string" && d.act) handleAction(d.pid, d.act);
  });
  setInterval(() => {
    syncRoster();
    room.emit("state", app.S).catch(() => {});
  }, HEARTBEAT_MS);
}
