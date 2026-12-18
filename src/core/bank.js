// Banco de preguntas: ids, sorteo y la regla "nadie responde sobre sí mismo".
// Todo aquí es puro (sin DOM ni red) para poder probarlo con `node --test`.
import { POINTS, RAPID_PTS } from "../config.js";
import { words } from "./text.js";

/** Id de la categoría "Datos del Equipo", que se arma con TEAM_Q en vez de con preguntas fijas por casilla. */
export const TEAM_CAT = "eq";
/** Prefijo de la clave de casilla en la ronda relámpago (no hay casilla real). */
export const RAPID_KEY = "rx";

/**
 * Arma el banco con ids cortos y posicionales:
 *   "cg10" = Cultura General, 10 pts, alternativa 0.   "t5" = pregunta 5 del equipo.
 * Las preguntas con `pending: true` se dejan fuera.
 */
export function buildBank(cats, teamQ) {
  const bank = {};
  for (const c of cats) {
    for (const p of POINTS) {
      (c.qs[p] || []).forEach((q, i) => {
        if (!q.pending) bank[`${c.id}${p / 10}${i}`] = { ...q, cat: c.id, tier: p };
      });
    }
  }
  teamQ.forEach((q, i) => {
    if (!q.pending) bank[`t${i}`] = { ...q, cat: TEAM_CAT };
  });
  return bank;
}

/** Ids de las alternativas de una casilla del tablero. */
export const cellIds = (bank, cat, pts) =>
  Object.keys(bank).filter((id) => bank[id].cat === cat && bank[id].tier === pts);

/** Ids de todas las preguntas del equipo. */
export const teamIds = (bank) => Object.keys(bank).filter((id) => bank[id].cat === TEAM_CAT);

/** Clave de casilla: "cg-10". */
export const cellKey = (cat, pts) => `${cat}-${pts}`;
export const parseCellKey = (key) => {
  const [cat, pts] = String(key).split("-");
  return { cat, pts: +pts };
};

/**
 * ¿La pregunta trata sobre quien se llama `playerName`?
 * Compara cada palabra del nombre del jugador con el primer nombre de `about` y sus apodos.
 * "Fercho" coincide con about "Fer" (por los apodos); "Ana María" coincide con about "Ana".
 */
export function isAboutName(question, playerName, aliases = {}) {
  const about = question && question.about;
  if (!about || !playerName) return false;
  const mine = words(playerName);
  return [].concat(about).some((person) => {
    const first = words(person)[0];
    const names = aliases[first] || [first];
    return mine.some((w) => names.some((n) => w === n || (n.length >= 4 && w.startsWith(n))));
  });
}

/**
 * Sortea una pregunta.
 * Orden de preferencia (la primera lista que no esté vacía gana):
 *   1. de la casilla, no usada en esta partida, no vista antes y no sobre quien responde
 *   2. de la casilla, no sobre quien responde (aunque ya se haya visto en otra partida)
 *   3. de `wide` (respaldo, p. ej. otras del equipo), con las mismas reglas
 *   4. último recurso: cualquiera de la casilla aunque sea sobre quien responde
 * Devuelve null si ya no queda ninguna.
 */
export function drawQuestion(ids, { used = [], seen = [], isSelf = () => false, wide = [], random = Math.random }) {
  const usedSet = new Set(used);
  const seenSet = new Set(seen);
  const avail = (list) => list.filter((id) => !usedSet.has(id));
  const fresh = (list) => list.filter((id) => !seenSet.has(id));
  const notSelf = (list) => list.filter((id) => !isSelf(id));
  const cell = avail(ids);
  const backup = avail(wide);
  const pool = [notSelf(fresh(cell)), notSelf(cell), notSelf(fresh(backup)), notSelf(backup), fresh(cell), cell].find(
    (list) => list.length,
  );
  return pool ? pool[Math.floor(random() * pool.length)] : null;
}

/** Datos de la pregunta en juego tal como se muestran: categoría, puntos y contenido. */
export function questionView(bank, cats, key, qid) {
  const { cat, pts } = parseCellKey(key);
  const q = bank[qid];
  if (!q) return { cat: { name: "—" }, pts: pts || 0, q: "", opts: [], a: -1 };
  const rapid = cat === RAPID_KEY;
  return {
    ...q,
    cat: rapid ? { name: "⚡ Ronda relámpago" } : cats.find((c) => c.id === q.cat),
    pts: rapid ? RAPID_PTS : pts,
  };
}

/** "Ana" o "Ana y Beto". */
export const aboutLabel = (about) => [].concat(about).join(" y ");
