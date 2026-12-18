// Contenido de EJEMPLO: personas y datos inventados, para que el juego funcione recién clonado.
// Para tu equipo, copia este archivo como content/private.js (no se sube al repo) y cámbialo.
// Formato de las preguntas: ver el inicio de src/data/questions.js.

/** Asistentes: el moderador puede cargarlos con un toque ("Cargar los N asistentes"). */
export const PLAYERS = ["Ana", "Beto", "Caro", "Dani", "Eli", "Fer"];

/**
 * Apodos: sirven para no preguntarle a alguien sobre sí mismo aunque entre con otro nombre.
 * La clave es el nombre con el que aparece en `about`, en minúsculas y sin tildes.
 */
export const ALIASES = {
  dani: ["dani", "daniela"],
  fer: ["fer", "fernando", "fercho"],
};

/** Categorías propias del equipo. Van en el tablero antes de "Datos del Equipo". */
export const CUSTOM_CATS = [
  { id: "dv", name: "Mundo Dev", short: "Dev", icon: "💻", qs: {
    10: [
      { q: "¿Qué significa la sigla HTML?", opts: ["HyperText Markup Language", "High Tech Modern Language", "HyperTool Multi Language", "Home Text Markup Language"], a: 0 },
      { q: "¿Qué comando de Git sube tus commits al repositorio remoto?", opts: ["git pull", "git push", "git commit", "git fetch"], a: 1 },
      { q: "¿Qué código HTTP significa «No encontrado»?", opts: ["200", "301", "404", "500"], a: 2 },
    ],
    20: [
      { q: "¿Quién creó Linux?", opts: ["Linus Torvalds", "Richard Stallman", "Bill Gates", "Steve Wozniak"], a: 0 },
      { q: "¿En qué año salió la primera versión de JavaScript?", opts: ["1991", "1995", "1999", "2002"], a: 1 },
      { q: "¿Qué estructura de datos funciona como «último en entrar, primero en salir»?", opts: ["Cola", "Pila", "Árbol", "Grafo"], a: 1 },
    ],
    30: [
      { q: "¿Cómo se llama la mascota de Go?", opts: ["Gopher", "Ferris", "Duke", "Tux"], a: 0 },
      { q: "¿Qué significa la «S» de SOLID?", opts: ["Single responsibility", "Separation of concerns", "Simple design", "Stateless"], a: 0 },
      { q: "¿Qué lenguaje tiene como mascota a un cangrejo llamado Ferris?", opts: ["Go", "Rust", "Kotlin", "Swift"], a: 1 },
    ],
    40: [
      { q: "Explica en una frase qué es una race condition.", oral: true, ans: "Cuando el resultado depende del orden en que corren procesos o hilos que comparten datos." },
      { q: "¿Qué hace git rebase?", oral: true, ans: "Vuelve a aplicar tus commits sobre otra base, para dejar el historial lineal." },
      { q: "Nombra las tres propiedades del teorema CAP.", oral: true, ans: "Consistencia, disponibilidad y tolerancia a particiones." },
    ],
  }},
];

// Datos del Equipo: cada casilla saca una pregunta de su nivel (`tier` = puntos). `about` es la persona
// (o lista de personas) de la que trata: a esa persona nunca le toca responderla.
// Las que sobran se juegan en la ronda relámpago.
export const TEAM_Q = [
  { about: "Ana", tier: 10, q: "¿Qué mascota tiene Ana?", opts: ["Un gato", "Un perro", "Una tortuga", "Un loro"], a: 2 },
  { about: "Beto", tier: 10, q: "¿De qué ciudad es Beto?", opts: ["Bogotá", "Lima", "Quito", "Ciudad de México"], a: 1 },
  { about: "Dani", tier: 10, q: "¿Dani prefiere tabs o espacios?", opts: ["Tabs", "Espacios"], a: 1 },
  { about: "Eli", tier: 10, q: "¿Qué toma Eli mientras programa?", opts: ["Café", "Té", "Mate", "Agua con gas"], a: 2 },
  { about: "Caro", tier: 20, q: "¿Qué deporte practica Caro los fines de semana?", opts: ["Escalada", "Natación", "Ciclismo", "Tenis"], a: 0 },
  { about: "Dani", tier: 20, q: "¿Cuál fue el primer lenguaje que aprendió Dani?", opts: ["Python", "Java", "C", "PHP"], a: 3 },
  { about: "Fer", tier: 20, q: "¿Cómo le dice el equipo a Fer?", opts: ["Fercho", "Nando", "Fefe", "Ferchito"], a: 0 },
  { about: "Eli", tier: 30, q: "¿Qué instrumento toca Eli?", opts: ["Guitarra", "Batería", "Saxofón", "Piano"], a: 2 },
  { about: "Fer", tier: 30, q: "¿Cuántos países ha visitado Fer?", opts: ["3", "7", "12", "20"], a: 2 },
  { about: "Beto", tier: 30, q: "¿Qué editor de código usa Beto?", opts: ["VS Code", "Vim", "Emacs", "IntelliJ"], a: 1 },
  { about: ["Ana", "Beto"], tier: 40, q: "¿En qué proyecto trabajaron juntos Ana y Beto antes de este equipo?", oral: true, ans: "La app de reservas" },
  { about: "Caro", tier: 40, q: "¿Qué comida no comería Caro nunca?", oral: true, ans: "Hígado" },
];
