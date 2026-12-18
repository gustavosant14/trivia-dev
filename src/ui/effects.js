// Efectos visuales: confeti, avisos cortos (toasts) y anuncios para lectores de pantalla.

const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let parts = [];
let raf = 0;

/** Lanza confeti con los colores dados. Respeta "reducir movimiento" del sistema. */
export function confetti(colors, count) {
  if (reduceMotion()) return;
  const canvas = document.getElementById("confetti");
  const W = (canvas.width = innerWidth);
  const H = (canvas.height = innerHeight);
  for (let i = 0; i < count; i++) {
    parts.push({
      x: W * (0.2 + Math.random() * 0.6),
      y: H * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -6 - Math.random() * 12,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      c: colors[i % colors.length],
      life: 0,
    });
  }
  if (raf) return;
  const ctx = canvas.getContext("2d");
  const frame = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter((p) => p.y < canvas.height + 40 && p.life < 260);
    for (const p of parts) {
      p.vy += 0.32;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      p.life += 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
      ctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(frame) : 0;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  raf = requestAnimationFrame(frame);
}

/** Aviso corto abajo de la pantalla. Se va solo. */
export function toast(message, ms = 3200) {
  const box = document.getElementById("toasts");
  if (!box) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  box.append(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 300);
  }, ms);
}

/** Texto para lectores de pantalla (región aria-live). */
export function announce(message) {
  const el = document.getElementById("announcer");
  if (el && el.textContent !== message) el.textContent = message;
}
