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
  | { kind: "pion-op"; square: string }; // een eigen pion op dit veld

export interface Mission {
  id: string;
  text: string; // kort, voor de lijst
  why: string; // waarom deze missie bij de opening hoort
  check: MissionCheck;
  before?: number; // uiterlijk bij deze eigen zet (zetnummer), anders tot het einde van de les
}

export interface Lesson {
  id: string;
  opening: string; // id in OPENINGS
  title: string;
  side: Side;
  intro: string;
  plan: string; // wat de coach zegt als de theorie op is
  missions: Mission[];
  /** Uitleg bij theoriezetten die niet in de hoofdlijn van de theoriepagina staan. Sleutel: zetten tot en met de zet. */
  notes: Record<string, string>;
}

/** Aantal eigen zetten na de theorie; daarna is de les klaar. */
export const LESSON_MOVES = 12;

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
];

export function lessonFor(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

export function lessonLines(lesson: Lesson): string[][] {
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

/** Is de missie in deze stelling gehaald? `sans` = alle gespeelde zetten (voor de rokade). */
export function missionMet(m: Mission, fen: string, side: Side, sans: string[], startWhite = true): boolean {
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
