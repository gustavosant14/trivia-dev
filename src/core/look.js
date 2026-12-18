// Avatar y color de cada jugador.
//
// Se guardan y viajan como ids ("robot", "coral"), nunca como emoji o colores sueltos, y siempre se
// validan contra estas listas. Así lo que llega por la red no se inserta tal cual en el HTML ni en
// un `style`.

export const AVATARS = [
  { id: "zorro", emoji: "🦊", label: "Zorro" },
  { id: "pulpo", emoji: "🐙", label: "Pulpo" },
  { id: "unicornio", emoji: "🦄", label: "Unicornio" },
  { id: "panda", emoji: "🐼", label: "Panda" },
  { id: "dino", emoji: "🦖", label: "Dinosaurio" },
  { id: "robot", emoji: "🤖", label: "Robot" },
  { id: "marciano", emoji: "👾", label: "Marciano" },
  { id: "mago", emoji: "🧙", label: "Mago" },
  { id: "ninja", emoji: "🥷", label: "Ninja" },
  { id: "buho", emoji: "🦉", label: "Búho" },
];

/** Colores vivos que se leen bien sobre el fondo oscuro. */
export const PLAYER_COLORS = [
  { id: "coral", hex: "#ff6b6b", label: "Coral" },
  { id: "mandarina", hex: "#ff9f43", label: "Mandarina" },
  { id: "amarillo", hex: "#feca57", label: "Amarillo" },
  { id: "lima", hex: "#a3e635", label: "Lima" },
  { id: "verde", hex: "#34d399", label: "Verde" },
  { id: "celeste", hex: "#38bdf8", label: "Celeste" },
  { id: "azul", hex: "#6c8cff", label: "Azul" },
  { id: "lavanda", hex: "#a78bfa", label: "Lavanda" },
  { id: "rosa", hex: "#f472b6", label: "Rosa" },
  { id: "plata", hex: "#cbd5e1", label: "Plata" },
];

const byId = (list, id) => (typeof id === "string" ? list.find((x) => x.id === id) : undefined);

/**
 * Se queda solo con un avatar y un color válidos (descarta cualquier otra cosa).
 * @returns {{ avatar?: string, color?: string }}
 */
export function cleanLook(look) {
  const out = {};
  if (look && byId(AVATARS, look.avatar)) out.avatar = look.avatar;
  if (look && byId(PLAYER_COLORS, look.color)) out.color = look.color;
  return out;
}

/** Un avatar y un color al azar, para que el formulario de entrada ya venga con algo elegido. */
export function randomLook(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)].id;
  return { avatar: pick(AVATARS), color: pick(PLAYER_COLORS) };
}

function hash(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}

/**
 * Avatar y color para mostrar a un jugador: los que eligió o, si no eligió (lo agregó el moderador
 * a mano), unos fijos que salen de su id para que no cambien entre pantallas.
 * @param {{ id?: string, avatar?: string, color?: string }} player
 */
export function lookOf(player) {
  const h = hash(String(player?.id ?? ""));
  return {
    avatar: byId(AVATARS, player?.avatar) || AVATARS[h % AVATARS.length],
    color: byId(PLAYER_COLORS, player?.color) || PLAYER_COLORS[Math.floor(h / AVATARS.length) % PLAYER_COLORS.length],
  };
}
