// Código QR del link de jugadores, para escanearlo desde la pantalla compartida.
import qrcode from "qrcode-generator";

const cache = new Map();

/** SVG del QR de `url` (se calcula una vez por URL). */
export function qrSvg(url) {
  if (!cache.has(url)) {
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    cache.set(url, qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: "Código QR para entrar a la sala" }));
  }
  return cache.get(url);
}
