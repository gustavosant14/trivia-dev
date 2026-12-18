import { NAME_MAX } from "../config.js";

/** Minúsculas y sin tildes, para comparar nombres. */
export const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // quita tildes y diéresis
    .toLowerCase();

/** Palabras normalizadas de un texto: "José Pérez" → ["jose", "perez"]. */
export const words = (s) =>
  norm(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Escapa texto para insertarlo en HTML. Todo texto que viene de un jugador pasa por aquí. */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Limpia un nombre escrito por un jugador: sin espacios de más y con largo máximo. */
export const cleanName = (s) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX);
