// Verificación de la clave del link de moderador.
// El build guarda solo el SHA-256 de la clave, así que leer el código publicado no la revela.
// Es una protección liviana para una dinámica interna: no reemplaza un login real.

/** SHA-256 en hexadecimal (WebCrypto: navegador y Node 20+). */
export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** ¿La clave del link coincide con el hash configurado? Sin clave o sin hash, nunca. */
export async function isModeratorKey(key, expectedHash) {
  if (!key || !expectedHash) return false;
  try {
    return (await sha256Hex(key)) === expectedHash;
  } catch {
    return false;
  }
}

/** Link para jugadores: el mismo de la página, sin la clave de moderador y conservando la sala. */
export function playerUrl(href) {
  const url = new URL(href);
  const room = url.searchParams.get("sala");
  url.search = room ? `?sala=${encodeURIComponent(room)}` : "";
  url.hash = "";
  return url.toString();
}
