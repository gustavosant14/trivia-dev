// Banco de preguntas generales del juego (públicas).
//
// Lo propio de cada equipo (asistentes, apodos, categorías propias y preguntas sobre el equipo) vive
// en `content/`: el build usa content/private.js si existe y, si no, el ejemplo content/example.js.
// Ver "Contenido del equipo" en el README.
//
// Formato de cada pregunta:
//   - Opción múltiple: { q, opts: [...], a }  → `a` es el índice de la opción correcta.
//   - Abierta (🎤):     { q, oral: true, ans } → se responde en voz alta y el moderador marca ✓ / ✗.
//   - pending: true      → todavía no tiene respuesta confirmada; no sale en el juego.
//
// Los ids son posicionales (ver core/bank.js): agrega preguntas nuevas AL FINAL de cada lista
// para no cambiar los ids de las existentes (el juego recuerda cuáles ya salieron).
//
// Cada casilla del tablero tiene varias alternativas: se sortea una y se evita repetir entre partidas.
// `icon` y `short` se usan en el tablero: en celulares se muestra el nombre corto.
import * as content from "#content";

export const BASE_CATS = [
  { id: "cg", name: "Cultura General", short: "Cultura", icon: "🌎", qs: {
    10: [
      { q: "¿Cuál es el planeta más grande del sistema solar?", opts: ["Saturno", "Júpiter", "Neptuno", "Urano"], a: 1 },
      { q: "¿Cuál es el océano más grande del mundo?", opts: ["Atlántico", "Índico", "Pacífico", "Ártico"], a: 2 },
      { q: "¿Cuántos lados tiene un hexágono?", opts: ["5", "6", "7", "8"], a: 1 },
      { q: "¿Cuál es el animal terrestre más rápido?", opts: ["León", "Guepardo", "Antílope", "Caballo"], a: 1 },
      { q: "¿En qué país está el Salar de Uyuni?", opts: ["Bolivia", "Ecuador", "Perú", "Chile"], a: 0 },
    ],
    20: [
      { q: "¿En qué año llegó el ser humano a la Luna?", opts: ["1965", "1969", "1972", "1959"], a: 1 },
      { q: "¿Quién pintó la Mona Lisa?", opts: ["Miguel Ángel", "Rafael", "Leonardo da Vinci", "Botticelli"], a: 2 },
      { q: "¿Cuál es el río más caudaloso del mundo?", opts: ["Nilo", "Amazonas", "Misisipi", "Yangtsé"], a: 1 },
      { q: "¿Cuál es el idioma con más hablantes nativos del mundo?", opts: ["Inglés", "Español", "Chino mandarín", "Hindi"], a: 2 },
      { q: "¿Qué gas absorben las plantas para hacer la fotosíntesis?", opts: ["Oxígeno", "Nitrógeno", "Dióxido de carbono", "Hidrógeno"], a: 2 },
    ],
    30: [
      { q: "¿Cuál es el único país cuya bandera no es rectangular ni cuadrada?", opts: ["Suiza", "Bután", "Nepal", "Vaticano"], a: 2 },
      { q: "¿Qué elemento químico tiene el símbolo “Au”?", opts: ["Plata", "Oro", "Aluminio", "Argón"], a: 1 },
      { q: "¿Cuál es el país más pequeño del mundo?", opts: ["Mónaco", "San Marino", "Vaticano", "Liechtenstein"], a: 2 },
      { q: "¿En qué año cayó el Muro de Berlín?", opts: ["1985", "1987", "1989", "1991"], a: 2 },
      { q: "¿Cuál es el metal más abundante en la corteza terrestre?", opts: ["Hierro", "Aluminio", "Cobre", "Oro"], a: 1 },
    ],
    40: [
      { q: "¿Cuál es la capital de Australia?", oral: true, ans: "Canberra" },
      { q: "¿Cuántos huesos tiene el cuerpo humano adulto?", opts: ["196", "206", "212", "226"], a: 1 },
      { q: "¿Cuál es la capital de Canadá?", oral: true, ans: "Ottawa" },
      { q: "¿Cuál es la capital de Nueva Zelanda?", oral: true, ans: "Wellington" },
      { q: "¿Cuál es la montaña más alta de América?", oral: true, ans: "Aconcagua" },
    ],
  }},
  { id: "tv", name: "TV y Series", short: "TV", icon: "📺", qs: {
    10: [
      { q: "¿En qué ciudad vive la familia Simpson?", opts: ["Shelbyville", "Quahog", "Springfield", "South Park"], a: 2 },
      { q: "¿De qué color es Bob Esponja?", opts: ["Rosado", "Amarillo", "Azul", "Verde"], a: 1 },
      { q: "¿Qué personaje de Friends es famoso por decir “How you doin'?”", opts: ["Chandler", "Ross", "Joey", "Phoebe"], a: 2 },
      { q: "¿Cómo se llama el niño que vive en un barril en la vecindad?", opts: ["Quico", "El Chavo", "Ñoño", "Godínez"], a: 1 },
      { q: "¿En qué serie aparece Eleven?", opts: ["Dark", "Stranger Things", "The Umbrella Academy", "Wednesday"], a: 1 },
    ],
    20: [
      { q: "En Breaking Bad, ¿qué alias usa Walter White?", opts: ["Heisenberg", "Schrödinger", "Oppenheimer", "Einstein"], a: 0 },
      { q: "¿Qué serie tiene como frase “Winter is coming”?", opts: ["The Witcher", "Game of Thrones", "Vikings", "The Last Kingdom"], a: 1 },
      { q: "En La Casa de Papel, ¿cómo se hace llamar el líder del atraco?", opts: ["Berlín", "Tokio", "El Profesor", "Río"], a: 2 },
      { q: "En Friends, ¿cuál es la profesión de Ross?", opts: ["Arqueólogo", "Paleontólogo", "Biólogo", "Geólogo"], a: 1 },
      { q: "En The Office, ¿cómo se llama el jefe de la sucursal de Scranton?", opts: ["Dwight Schrute", "Jim Halpert", "Michael Scott", "Andy Bernard"], a: 2 },
    ],
    30: [
      { q: "¿Cómo se llama la cafetería de Friends?", opts: ["Monk's Café", "Central Perk", "Luke's Diner", "MacLaren's"], a: 1 },
      { q: "¿Cuántas temporadas tiene Game of Thrones?", opts: ["6", "7", "8", "9"], a: 2 },
      { q: "¿En qué serie trabajan en la empresa de papel Dunder Mifflin?", opts: ["Parks and Recreation", "The Office", "Silicon Valley", "Suits"], a: 1 },
      { q: "En El juego del calamar, ¿cuál es el primer juego?", opts: ["Tira y afloja", "Luz roja, luz verde", "Las canicas", "El panal"], a: 1 },
      { q: "¿En qué ciudad pasa Breaking Bad?", opts: ["Phoenix", "Albuquerque", "Las Vegas", "El Paso"], a: 1 },
    ],
    40: [
      { q: "¿Cómo se llama el pueblo donde ocurre Stranger Things?", oral: true, ans: "Hawkins (Indiana)" },
      { q: "En Yo soy Betty, la fea, ¿cómo se llama la empresa de moda?", oral: true, ans: "Ecomoda" },
      { q: "¿Qué actor interpreta a Walter White en Breaking Bad?", oral: true, ans: "Bryan Cranston" },
      { q: "¿Qué actor interpreta a Tyrion Lannister en Game of Thrones?", oral: true, ans: "Peter Dinklage" },
      { q: "En Pedro el Escamoso, ¿cuáles son los apellidos de Pedro?", oral: true, ans: "Coral Tavera" },
    ],
  }},
  { id: "mu", name: "Música", short: "Música", icon: "🎵", qs: {
    10: [
      { q: "¿Qué banda canta “Bohemian Rhapsody”?", opts: ["The Beatles", "Queen", "Pink Floyd", "Led Zeppelin"], a: 1 },
      { q: "¿Quién canta “Shape of You”?", opts: ["Justin Bieber", "Sam Smith", "Ed Sheeran", "Harry Styles"], a: 2 },
      { q: "¿De qué país es la banda Soda Stereo?", opts: ["Chile", "Argentina", "México", "Uruguay"], a: 1 },
      { q: "¿De dónde es Bad Bunny?", opts: ["República Dominicana", "Puerto Rico", "Panamá", "Colombia"], a: 1 },
      { q: "¿De qué ciudad es Karol G?", opts: ["Bogotá", "Medellín", "Cali", "Cartagena"], a: 1 },
    ],
    20: [
      { q: "¿Qué grupo de K-pop canta “Dynamite”?", opts: ["BLACKPINK", "EXO", "BTS", "TWICE"], a: 2 },
      { q: "¿Entre qué años salió “Despacito” de Luis Fonsi y Daddy Yankee?", opts: ["2010 – 2013", "2014 – 2016", "2017 – 2019", "2020 – 2022"], a: 2 },
      { q: "¿Quién canta “Hips Don't Lie” junto a Shakira?", opts: ["Pitbull", "Wyclef Jean", "Sean Paul", "Akon"], a: 1 },
      { q: "¿Qué banda canta “Yellow”?", opts: ["Oasis", "Coldplay", "Radiohead", "U2"], a: 1 },
      { q: "¿Cuántos integrantes tenían The Beatles?", opts: ["3", "4", "5", "6"], a: 1 },
    ],
    30: [
      { q: "¿Cuál es el nombre real de Bad Bunny?", opts: ["Juan Luis Morera", "Benito Antonio Martínez", "Ramón Luis Ayala", "José Álvaro Osorio"], a: 1 },
      { q: "¿Entre qué años salió el disco “Thriller” de Michael Jackson?", opts: ["1975 – 1979", "1980 – 1984", "1985 – 1989", "1990 – 1994"], a: 1 },
      { q: "¿Entre qué años salió “Gasolina” de Daddy Yankee?", opts: ["2000 – 2003", "2004 – 2006", "2007 – 2009", "2010 – 2012"], a: 1 },
      { q: "¿Cuál es el nombre real de Lady Gaga?", opts: ["Stefani Germanotta", "Alecia Moore", "Robyn Fenty", "Katheryn Hudson"], a: 0 },
      { q: "¿Entre qué años salió “Billie Jean” de Michael Jackson?", opts: ["1975 – 1979", "1980 – 1984", "1985 – 1989", "1990 – 1994"], a: 1 },
    ],
    40: [
      { q: "Carlos Vives y Shakira cantaron juntos “La ___”. Completa el título.", oral: true, ans: "La Bicicleta" },
      { q: "¿Entre qué años salió “Smells Like Teen Spirit” de Nirvana?", opts: ["1989 – 1990", "1991 – 1992", "1993 – 1994", "1995 – 1996"], a: 1 },
      { q: "¿Entre qué años salió “Bohemian Rhapsody” de Queen?", opts: ["1971 – 1972", "1973 – 1974", "1975 – 1976", "1977 – 1978"], a: 2 },
      { q: "Juanes cantó “A Dios le pido” y “La camisa ___”. Completa el título.", oral: true, ans: "La camisa negra" },
      { q: "¿Entre qué años salió “Wonderwall” de Oasis?", opts: ["1982 – 1986", "1987 – 1991", "1992 – 1996", "1997 – 2001"], a: 2 },
    ],
  }},
  { id: "eq", name: "Datos del Equipo", short: "Equipo", icon: "👥", pool: true, qs: {} },
  { id: "vf", name: "Verdadero o falso absurdo", short: "V o F", icon: "🤔", qs: {
    10: [
      { q: "Los pulpos tienen tres corazones.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "Los wombats hacen popó en forma de cubo.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "Los pingüinos viven en el Polo Norte.", opts: ["Verdadero", "Falso"], a: 1 },
      { q: "Los flamencos son rosados por lo que comen.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "Los murciélagos son ciegos.", opts: ["Verdadero", "Falso"], a: 1 },
    ],
    20: [
      { q: "La Gran Muralla China se ve a simple vista desde el espacio.", opts: ["Verdadero", "Falso"], a: 1 },
      { q: "Técnicamente, las bananas son bayas y las fresas no.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "Los peces dorados solo tienen 3 segundos de memoria.", opts: ["Verdadero", "Falso"], a: 1 },
      { q: "Los camellos guardan agua en la joroba.", opts: ["Verdadero", "Falso"], a: 1 },
      { q: "La miel bien guardada nunca se echa a perder.", opts: ["Verdadero", "Falso"], a: 0 },
    ],
    30: [
      { q: "En Venus, un día dura más que un año.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "Los tiburones existen desde antes que los árboles.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "Napoleón era excepcionalmente bajito para su época.", opts: ["Verdadero", "Falso"], a: 1 },
      { q: "Las vacas tienen un estómago dividido en cuatro partes.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "El corazón de una ballena azul es del tamaño de un carro pequeño.", opts: ["Verdadero", "Falso"], a: 0 },
    ],
    40: [
      { q: "Cleopatra vivió más cerca en el tiempo de la llegada a la Luna que de la construcción de la Gran Pirámide de Guiza.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "La Universidad de Oxford es más antigua que el Imperio Azteca.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "Hay más árboles en la Tierra que estrellas en la Vía Láctea.", opts: ["Verdadero", "Falso"], a: 0 },
      { q: "El Everest es el punto de la Tierra más alejado de su centro.", opts: ["Verdadero", "Falso"], a: 1 },
      { q: "Hay más partidas posibles de ajedrez que átomos en el universo observable.", opts: ["Verdadero", "Falso"], a: 0 },
    ],
  }},
];

/** Arma el tablero: las categorías propias del equipo van justo antes de "Datos del Equipo". */
export function buildCats(customCats = []) {
  const team = BASE_CATS.findIndex((c) => c.pool);
  return [...BASE_CATS.slice(0, team), ...customCats, ...BASE_CATS.slice(team)];
}

export const CATS = buildCats(content.CUSTOM_CATS);
export const TEAM_Q = content.TEAM_Q;
export const PLAYERS = content.PLAYERS;
export const ALIASES = content.ALIASES;
