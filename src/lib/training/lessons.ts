// Les-partijen: een opening spelen tegen Stockfish met een coach die meekijkt.
// - Openingsfase: de tegenstander speelt theorie (de lijnen van de openingsoefening); de coach legt elke
//   theoriezet uit met vaste teksten (theoriepagina + `notes`), en zegt het als je de theorie verlaat.
// - Middenspel: de coach noemt het plan; je probeert de missies te halen. Missies worden met vaste regels
//   op het bord gecontroleerd, niet door het taalmodel. Gecontroleerd door scripts/check-theory.mts.

import { Chess, type Square } from "chess.js";
import { OPENINGS, type OpeningDrill, type Side } from "./drills";
import { OPENING_THEORY } from "./opening-theory";
import { bookMoves } from "./tree";

/** Een missie is een eenvoudige, controleerbare bewering over je eigen stukken. */
export type MissionCheck =
  | { kind: "ontwikkeld" } // geen paard of loper meer op het beginveld
  | { kind: "gerokeerd" }
  | { kind: "toren-op-lijn"; file: string } // een eigen toren op deze lijn
  | { kind: "pion-op"; square: string } // een eigen pion op dit veld
  | { kind: "stuk-op"; piece: "n" | "b" | "r" | "q" | "k"; squares: string[] }; // een eigen stuk op een van deze velden

/** Eén stap van een aanvalsplan: vooraf uitgelegd, daarna op het bord gecontroleerd. */
export interface PlanStep {
  id: string;
  text: string; // bv. "Paard naar e5"
  why: string; // waarom deze stap, vooraf getoond
  check: MissionCheck;
  target: string[]; // velden om op het bord te markeren
}

export interface Mission {
  id: string;
  text: string; // kort, voor de lijst
  why: string; // waarom deze missie bij de opening hoort
  check: MissionCheck;
  before?: number; // uiterlijk bij deze eigen zet (zetnummer), anders tot het einde van de les
}

export interface Lesson {
  id: string;
  kind?: "missies" | "opening" | "aanval"; // standaard: missies
  opening: string; // id in OPENINGS
  title: string;
  side: Side;
  intro: string;
  plan: string; // wat de coach zegt als de theorie op is
  missions: Mission[];
  /** Uitleg bij theoriezetten die niet in de hoofdlijn van de theoriepagina staan. Sleutel: zetten tot en met de zet. */
  notes: Record<string, string>;
  /** Eigen theorielijnen (anders die van de openingsoefening), bv. de lijn die naar de aanvalsstructuur leidt. */
  lines?: string[][];
  /** Aanval: de stappen van het plan, in volgorde. */
  steps?: PlanStep[];
  /** Aanval: wat de coach zegt als alle stappen gezet zijn. */
  finale?: string;
  /** Aanval: geslaagd bij minstens deze winstkans (%) aan het eind. */
  minWin?: number;
}

/** Aantal eigen zetten na de theorie; daarna is de les klaar. */
export const LESSON_MOVES = 12;

/** Aanval: zoveel eigen zetten mag je nog spelen als de opstelling staat; en maximaal zoveel na de theorie. */
export const ATTACK_AFTER = 6;
export const ATTACK_MAX = 22;

/** Minimale winstkans (%) aan het eind om de les als geslaagd te tellen: niet duidelijk slechter staan. */
export const LESSON_MIN_WIN = 40;

/** Opening leren: voor elke opening een les met de theorielijnen van de oefening en uitleg bij elke zet. */
const OPENING_LESSONS: Lesson[] = OPENING_THEORY.map((t) => {
  const notes: Record<string, string> = {};
  for (const [prefix, moves] of t.branches) {
    const played = prefix.split(" ");
    for (const [san, why] of moves) {
      played.push(san);
      notes[played.join(" ")] = why;
    }
  }
  return {
    id: t.id,
    kind: "opening",
    opening: t.id,
    title: t.title,
    side: t.side,
    intro: `${t.core} De tegenstander speelt de bekende varianten; de coach legt elke zet uit en zegt het als je de theorie verlaat. Daarna speel je nog ${LESSON_MOVES} zetten met het plan.`,
    plan: t.plan,
    missions: [],
    notes,
  };
});

export const LESSONS: Lesson[] = [
  ...OPENING_LESSONS,
  {
    id: "pillsbury",
    kind: "aanval",
    opening: "damegambiet",
    title: "Pillsbury-aanval",
    side: "w",
    intro:
      "Een klassieke koningsaanval uit het geweigerde Damegambiet. Je paard komt op e5, gesteund door f4; je loper en dame richten zich samen op h7. Na de theorie zegt de coach vóór elke zet welke stap van het plan aan de beurt is, en rekent hij met Stockfish na of die stap nu kan.",
    plan: "De theorie is op. Nu het plan van Pillsbury: loper naar d3, rokeren, paard naar e5, f4, en de dame via f3 naar h3. De coach zegt bij elke stap of hij nu kan.",
    finale:
      "Je aanvalsopstelling staat. Zoek nu de doorbraak: f5 opent lijnen, en kijk of een offer op h7 of een paardsprong naar g4 werkt. Vraag de coach gerust om uitleg.",
    minWin: 55,
    missions: [],
    lines: ["d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 b6 cxd5 exd5".split(" ")],
    steps: [
      {
        id: "loper",
        text: "Loper naar d3, gericht op h7",
        why: "De loper op de diagonaal b1–h7 kijkt naar h7, het veld voor de zwarte koning. Wordt hij verjaagd, houd hem dan op die diagonaal (c2 of b1).",
        check: { kind: "stuk-op", piece: "b", squares: ["b1", "c2", "d3", "e4", "f5"] },
        target: ["d3"],
      },
      {
        id: "rokeer",
        text: "Rokeer kort",
        why: "Je koning in veiligheid en de toren naar f1, achter de f-pion die straks naar voren gaat.",
        check: { kind: "gerokeerd" },
        target: ["g1"],
      },
      {
        id: "paard",
        text: "Paard naar e5",
        why: "Het paard op e5 is de spil van de aanval: het staat in het centrum en kijkt naar f7 en d7. Zwart kan het alleen met …f6 verjagen, en dat verzwakt de eigen koning.",
        check: { kind: "stuk-op", piece: "n", squares: ["e5"] },
        target: ["e5"],
      },
      {
        id: "f4",
        text: "f4: steun het paard",
        why: "De f-pion dekt het paard. Slaat zwart op e5, dan slaat f4 terug en gaat de f-lijn open naar de zwarte koning.",
        check: { kind: "pion-op", square: "f4" },
        target: ["f4"],
      },
      {
        id: "dame-f3",
        text: "Dame naar f3",
        why: "De dame gaat naar de koningsvleugel, achter de f-pion, op weg naar h3.",
        check: { kind: "stuk-op", piece: "q", squares: ["f3"] },
        target: ["f3"],
      },
      {
        id: "dame-h3",
        text: "Dame naar h3: druk op h7",
        why: "Dame en loper vallen samen h7 aan. Zwart moet zich nu steeds verdedigen.",
        check: { kind: "stuk-op", piece: "q", squares: ["h3", "h4", "h5"] },
        target: ["h3"],
      },
    ],
    notes: {
      "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7": "Zwart ontwikkelt en houdt c5 en e5 in de gaten.",
      "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1": "De toren gaat naar de c-lijn, die straks opengaat.",
      "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 b6": "Zwart wil de loper op b7 zetten, gericht op het centrum.",
      "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 b6 cxd5":
        "Wit ruilt op d5. Zo ligt de zwarte pionstructuur vast en krijgt wit het veld e5 voor zijn paard.",
      "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 b6 cxd5 exd5":
        "Zwart slaat terug met de pion. Nu is de structuur er waarin de Pillsbury-aanval werkt.",
    },
  },
];

export function lessonFor(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

export function lessonLines(lesson: Lesson): string[][] {
  if (lesson.lines) return lesson.lines;
  return OPENINGS.find((o) => o.id === lesson.opening)?.lines ?? [];
}

/** Uitleg bij de laatste zet van `played`, als die in de theorie staat. */
export function bookNote(lesson: Lesson, played: string[]): string | undefined {
  const key = played.join(" ");
  if (lesson.notes[key]) return lesson.notes[key];
  const theory = OPENING_THEORY.find((t) => t.id === lesson.opening);
  if (!theory || played.length > theory.steps.length) return undefined;
  return played.every((m, i) => theory.steps[i][0] === m) ? theory.steps[played.length - 1][1] : undefined;
}

/** Sleutel van een stelling zonder zetnummers: stukken, wie aan zet, rokade, en-passant. */
export function positionKey(fen: string): string {
  return fen.split(" ").slice(0, 4).join(" ");
}

interface BookEntry {
  next: Map<string, { prefixes: string[][]; count: number }>; // theoriezet → zettenreeksen tot en met die zet, aantal lijnen
}

const bookCache = new Map<string, Map<string, BookEntry>>();

/**
 * Theorie per stelling (niet per zettenvolgorde), zodat een andere volgorde naar dezelfde stelling
 * (transpositie) ook als theorie telt.
 */
function bookIndex(lesson: Lesson): Map<string, BookEntry> {
  let index = bookCache.get(lesson.id);
  if (index) return index;
  index = new Map();
  for (const line of lessonLines(lesson)) {
    const c = new Chess();
    for (let i = 0; i <= line.length; i++) {
      const key = positionKey(c.fen());
      const entry = index.get(key) ?? { next: new Map() };
      index.set(key, entry);
      if (i === line.length) break;
      const san = c.move(line[i]).san;
      const prev = entry.next.get(san);
      entry.next.set(san, {
        prefixes: [...(prev?.prefixes ?? []), line.slice(0, i + 1)],
        count: (prev?.count ?? 0) + 1,
      });
    }
  }
  bookCache.set(lesson.id, index);
  return index;
}

/**
 * Naam van de variant op basis van stellingen (niet de zettenvolgorde): de variant waarvan de stelling het laatst
 * in de partij voorkwam, bij gelijkspel de langste. `fens` = alle stellingen van de partij tot nu toe.
 */
export function variationByPosition(drill: OpeningDrill, fens: string[]): string | null {
  const seen = new Map<string, number>();
  fens.forEach((f, i) => seen.set(positionKey(f), i));
  let best: { name: string; at: number; len: number } | null = null;
  for (const v of drill.variations) {
    const c = new Chess();
    try {
      for (const m of v.moves) c.move(m);
    } catch {
      continue;
    }
    const at = seen.get(positionKey(c.fen()));
    if (at === undefined) continue;
    if (!best || at > best.at || (at === best.at && v.moves.length > best.len))
      best = { name: v.name, at, len: v.moves.length };
  }
  return best?.name ?? null;
}

/** Komt deze stelling in de theorie van de les voor (ook via een andere zettenvolgorde)? */
export function inBook(lesson: Lesson, fen: string): boolean {
  return bookIndex(lesson).has(positionKey(fen));
}

/** Theoriezetten in deze stelling, met het aantal lijnen waarin ze voorkomen. */
export function bookMovesAt(lesson: Lesson, fen: string): { san: string; count: number }[] {
  const entry = bookIndex(lesson).get(positionKey(fen));
  return entry ? [...entry.next].map(([san, v]) => ({ san, count: v.count })) : [];
}

/** Uitleg bij theoriezet `san` in stelling `fen` (ook na een transpositie). */
export function bookNoteAt(lesson: Lesson, fen: string, san: string): string | undefined {
  // Dezelfde stelling kan via verschillende zettenreeksen ontstaan; de eerste reeks met uitleg telt.
  const hit = bookIndex(lesson).get(positionKey(fen))?.next.get(san);
  for (const prefix of hit?.prefixes ?? []) {
    const note = bookNote(lesson, prefix);
    if (note) return note;
  }
  return undefined;
}

/** Theoriezetten in deze stelling (leeg = buiten de theorie of de theorie is op). */
export function lessonBookMoves(lesson: Lesson, played: string[]): string[] {
  return bookMoves(lessonLines(lesson), played);
}

const HOME: Record<Side, Record<string, string[]>> = {
  w: { n: ["b1", "g1"], b: ["c1", "f1"] },
  b: { n: ["b8", "g8"], b: ["c8", "f8"] },
};

/** Is de missie (of planstap) in deze stelling gehaald? `sans` = alle gespeelde zetten (voor de rokade). */
export function missionMet(
  m: Pick<Mission, "check">,
  fen: string,
  side: Side,
  sans: string[],
  startWhite = true,
): boolean {
  const chess = new Chess(fen);
  const c = m.check;
  switch (c.kind) {
    case "ontwikkeld":
      return Object.entries(HOME[side]).every(([type, squares]) =>
        squares.every((sq) => {
          const p = chess.get(sq as Square);
          return !(p && p.color === side && p.type === type);
        }),
      );
    case "gerokeerd": {
      const offset = startWhite === (side === "w") ? 0 : 1; // index van de eerste zet van `side`
      return sans.some((s, i) => i % 2 === offset && s.startsWith("O-O"));
    }
    case "toren-op-lijn":
      return chess
        .board()
        .flat()
        .some((p) => p && p.color === side && p.type === "r" && p.square[0] === c.file);
    case "stuk-op":
      return c.squares.some((sq) => {
        const p = chess.get(sq as Square);
        return !!p && p.color === side && p.type === c.piece;
      });
    case "pion-op": {
      const p = chess.get(c.square as Square);
      return !!p && p.color === side && p.type === "p";
    }
  }
}

/** Is de termijn voorbij na je eigen zet met dit zetnummer? */
export function missionExpired(m: Mission, moveNumber: number): boolean {
  return m.before !== undefined && moveNumber >= m.before;
}
