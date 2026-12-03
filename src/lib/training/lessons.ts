// Les-partijen: een opening spelen tegen Stockfish met een coach die meekijkt.
// - Openingsfase: de tegenstander speelt theorie (de lijnen van de openingsoefening); de coach legt elke
//   theoriezet uit met vaste teksten (theoriepagina + `notes`), en zegt het als je de theorie verlaat.
// - Middenspel: de coach noemt het plan; je probeert de missies te halen. Missies worden met vaste regels
//   op het bord gecontroleerd, niet door het taalmodel. Gecontroleerd door scripts/check-theory.mts.

import { Chess, type Square } from "chess.js";
import { OPENINGS, type Side } from "./drills";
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
  kind?: "missies" | "aanval"; // standaard: missies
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

export const LESSONS: Lesson[] = [
  {
    id: "damegambiet",
    opening: "damegambiet",
    title: "Damegambiet",
    side: "w",
    intro:
      "Je speelt het Damegambiet met wit. De tegenstander kiest een van de bekende antwoorden: geweigerd, Slavisch of aangenomen. De coach legt elke theoriezet uit en zegt het als je ervan afwijkt. Na de theorie speel je het middenspel uit met een plan.",
    plan: "De theorie is op. Het plan: rokeer, zet je torens op c1 en d1 en houd druk op d5. Neemt zwart op c4, haal de pion terug met je loper. Komt er een ruil op d5 met zwarte pionnen op c6 en d5, dan is de minderheidsaanval b4–b5 het plan.",
    missions: [
      {
        id: "ontwikkel",
        text: "Ontwikkel je paarden en lopers, uiterlijk bij zet 10",
        why: "Lichte stukken eerst in het spel, dan pas plannen maken.",
        check: { kind: "ontwikkeld" },
        before: 10,
      },
      {
        id: "rokeer",
        text: "Rokeer, uiterlijk bij zet 12",
        why: "Je koning in veiligheid en je toren naar het midden.",
        check: { kind: "gerokeerd" },
        before: 12,
      },
      {
        id: "c-lijn",
        text: "Zet een toren op de c-lijn",
        why: "Na c4 gaat de c-lijn vaak open. Een toren op c1 zet druk op c6 en c7.",
        check: { kind: "toren-op-lijn", file: "c" },
      },
    ],
    notes: {
      // Slavisch
      "d4 d5 c4 c6": "Slavisch: zwart dekt d5 met de c-pion en houdt de loper op c8 vrij.",
      "d4 d5 c4 c6 Nf3": "Ontwikkelt en houdt e5 onder controle.",
      "d4 d5 c4 c6 Nf3 Nf6": "Zwart ontwikkelt en dekt d5 nog eens.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3": "Valt d5 nog een keer aan.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4":
        "Zwart slaat op c4. Met c6 achter de hand kan zwart de pion soms met b5 vasthouden.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4": "Voorkomt b5, zodat zwart de pion niet kan vasthouden.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5": "De loper komt naar buiten vóór e6, net als in het Caro-Kann.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3": "Opent de loper op f1 om de pion op c4 terug te nemen.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6": "Zwart opent de loper op f8.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4": "Wit heeft de pion terug en een prettig centrum.",
      "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4": "Zwart pent het paard op c3 en rokeert straks.",
      // Damegambiet aangenomen
      "d4 d5 c4 dxc4": "Zwart neemt de pion. Wit krijgt hem bijna altijd terug en heeft dan het centrum.",
      "d4 d5 c4 dxc4 Nf3": "Ontwikkelt en voorkomt e5.",
      "d4 d5 c4 dxc4 Nf3 Nf6": "Zwart ontwikkelt.",
      "d4 d5 c4 dxc4 Nf3 Nf6 e3": "Opent de loper op f1 om c4 terug te nemen.",
      "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6": "Zwart opent de loper op f8.",
      "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4": "De pion is terug.",
      "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5": "Zwart valt d4 aan, het witte centrum.",
      "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O": "Wit rokeert.",
      "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6": "Zwart bereidt b5 voor om de loper te verjagen.",
    },
  },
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
