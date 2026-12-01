// Theoriepagina's per oefenonderdeel. De zetten, pijlen en velden worden gecontroleerd door
// scripts/check-theory.mts (legaal en geen fout volgens Stockfish). De "waarom"-teksten zijn handgeschreven
// schaaktheorie; die kan de engine niet controleren. De "wat"-regel per zet maakt de app zelf met chess.js.

import type { Side } from "./drills";

/** Pijl op het bord: "plan" = wat je wilt bereiken, "dreiging" = gevaar of aanval, "idee" = mogelijke zet. */
export type TheoryArrow = [from: string, to: string, kind?: "plan" | "dreiging" | "idee"];

export interface TheoryMarks {
  arrows?: TheoryArrow[];
  squares?: string[]; // gemarkeerde velden
}

export interface TheoryStep extends TheoryMarks {
  san: string;
  why: string;
}

export interface TheoryPage {
  id: string;
  section: "eindspel" | "tactiek";
  title: string;
  core: string; // samenvatting van de techniek in 1-2 zinnen
  goal: string; // hoofddoel in één zin
  fen: string;
  side: Side; // jouw kant (bepaalt de bordrichting)
  start: TheoryMarks & { text: string }; // uitleg bij de beginstelling
  steps: TheoryStep[];
  remember: string[];
  practice: { position: string } | { theme: string };
}

export const THEORY: TheoryPage[] = [
  {
    id: "lucena",
    section: "eindspel",
    title: "Lucena: de brug bouwen",
    core: "De belangrijkste winstmethode in het toreneindspel met één pion. Je koning staat voor zijn pion, maar komt er niet uit zonder steeds schaak te krijgen. Met je toren bouw je een 'brug' die de schaakjes blokkeert.",
    goal: "Je koning uit de hoek halen en de pion laten promoveren, ondanks de schaakjes van de zwarte toren.",
    fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
    side: "w",
    start: {
      text: "Je koning op b8 zit opgesloten voor zijn eigen pion. De zwarte koning houdt c7 en c8 in de gaten, en de zwarte toren op de a-lijn staat klaar om schaak te geven zodra je koning de hoek uit loopt.",
      squares: ["b8", "b7"],
      arrows: [["d8", "c7", "dreiging"]],
    },
    steps: [
      {
        san: "Rd1+",
        why: "Eerst de zwarte koning wegjagen. Je toren snijdt hem af op de d-lijn, zodat hij niet meer naar de pion kan.",
        arrows: [["d1", "d8", "plan"]],
      },
      {
        san: "Ke7",
        why: "Zwart moet opzij. De d-lijn is nu voor de zwarte koning afgesloten.",
      },
      {
        san: "Rd4",
        why: "De brug: je toren gaat naar de vierde rij. Later schuift hij naar b4 om de schaakjes langs de b-lijn te blokkeren.",
        arrows: [["d4", "b4", "plan"]],
      },
      {
        san: "Ra1",
        why: "Zwart kan niets doen tegen het plan en wacht af.",
      },
      {
        san: "Kc7",
        why: "Nu loopt je koning de hoek uit. Vanaf c7 dekt hij de pion nog steeds.",
        squares: ["b8"],
      },
      {
        san: "Rc1+",
        why: "Zwart begint schaak te geven, want anders loopt de pion door naar b8.",
        arrows: [["c1", "c7", "dreiging"]],
      },
      {
        san: "Kb6",
        why: "Je koning loopt naar beneden, richting je toren op de vierde rij.",
        arrows: [["b6", "b5", "plan"]],
      },
      {
        san: "Rb1+",
        why: "Weer schaak, nu langs de b-lijn.",
        arrows: [["b1", "b6", "dreiging"]],
      },
      {
        san: "Kc6",
        why: "Opzij stappen. De pion op b7 blijft gedekt door je koning.",
      },
      {
        san: "Rc1+",
        why: "Zwart blijft schaak geven; iets anders helpt niet.",
        arrows: [["c1", "c6", "dreiging"]],
      },
      {
        san: "Kb5",
        why: "Je koning staat nu naast de vierde rij, precies waar de brug komt.",
        arrows: [["d4", "b4", "plan"]],
      },
      {
        san: "Rb1+",
        why: "Het laatste schaak.",
        arrows: [["b1", "b5", "dreiging"]],
      },
      {
        san: "Rb4",
        why: "De brug is klaar: je toren blokkeert de b-lijn en wordt door je koning gedekt. Zwart heeft geen schaakjes meer en de pion promoveert.",
        squares: ["b4", "b8"],
      },
    ],
    remember: [
      "Snijd eerst de vijandelijke koning af met je toren.",
      "Zet je toren op de vierde rij, klaar om tussen te schuiven.",
      "Loop met je koning naar je toren; bij het laatste schaak blokkeert de toren.",
    ],
    practice: { position: "lucena" },
  },
  {
    id: "fork",
    section: "tactiek",
    title: "Vork",
    core: "Bij een vork valt één stuk twee vijandelijke stukken tegelijk aan. De tegenstander kan er maar één redden.",
    goal: "Materiaal winnen door twee doelen tegelijk aan te vallen, het liefst met schaak, zodat de tegenstander geen tijd heeft om allebei te redden.",
    fen: "r3kb2/pp3ppp/8/1N6/8/8/PPP2PPP/R3K3 w - - 0 1",
    side: "w",
    start: {
      text: "Kijk naar de zwarte koning op e8 en de toren op a8. Vanaf c7 kan je paard ze allebei aanvallen, en niemand verdedigt dat veld.",
      squares: ["c7", "e8", "a8"],
      arrows: [["b5", "c7", "idee"]],
    },
    steps: [
      {
        san: "Nc7+",
        why: "Het paard geeft schaak en valt tegelijk de toren aan. Dat is de vork.",
        arrows: [
          ["c7", "e8", "dreiging"],
          ["c7", "a8", "dreiging"],
        ],
      },
      {
        san: "Kd7",
        why: "Schaak moet eerst opgelost worden. Zwart heeft geen zet die de koning redt en tegelijk de toren dekt.",
        arrows: [["c7", "a8", "dreiging"]],
      },
      {
        san: "Nxa8",
        why: "Je slaat de toren en staat een hele toren voor.",
        squares: ["a8"],
      },
    ],
    remember: [
      "Zoek twee doelen die je met één zet tegelijk kunt raken: de koning, de dame, een toren of ongedekte stukken.",
      "Een vork met schaak is het sterkst: de tegenstander moet eerst de koning redden.",
      "Het paard is de bekendste vorker, maar pionnen, dames en andere stukken kunnen het ook.",
    ],
    practice: { theme: "fork" },
  },
];

export function theoryPage(id: string): TheoryPage | undefined {
  return THEORY.find((t) => t.id === id);
}

/** Id van de theoriepagina bij een oefening of puzzelthema, als die er is. */
export function theoryFor(practice: { position: string } | { theme: string }): string | undefined {
  return THEORY.find((t) =>
    "position" in practice
      ? "position" in t.practice && t.practice.position === practice.position
      : "theme" in t.practice && t.practice.theme === practice.theme,
  )?.id;
}
