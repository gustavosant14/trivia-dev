import { cleanLook, randomLook } from "../core/look.js";

// Preferencias e identidad guardadas en el navegador. Si localStorage no está disponible
// (modo privado estricto, iframe sin permisos), todo sigue funcionando sin guardar.

const PREFIX = "trivia-";

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento: la preferencia vale solo para esta visita.
  }
}

/**
 * @typedef {{ pid: string, name: string, spectator: boolean, avatar: string, color: string }} Identity
 */

/**
 * Identidad del jugador en este navegador. El `pid` se mantiene al recargar,
 * así quien recarga la página vuelve a su mismo lugar en el equipo.
 * Si todavía no eligió avatar y color, viene uno al azar para que el formulario ya tenga algo marcado.
 * @returns {Identity}
 */
export function loadIdentity() {
  const saved = readJSON("me", null);
  const look = { ...randomLook(), ...cleanLook(saved) };
  if (saved && typeof saved.pid === "string") {
    const name = typeof saved.name === "string" ? saved.name : "";
    return { pid: saved.pid, name, spectator: !!saved.spectator, ...look };
  }
  return { pid: `p${Math.random().toString(36).slice(2, 10)}`, name: "", spectator: false, ...look };
}

export const saveIdentity = (me) => writeJSON("me", me);
