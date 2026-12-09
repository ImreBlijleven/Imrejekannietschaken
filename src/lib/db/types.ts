// Datamodel. Elk record heeft een UUID, updatedAt en schemaVersion zodat het later
// zonder conflicten naar een server-database (bv. Supabase) gesynchroniseerd kan worden.

import type { Label, Score } from "../chess/evaluation";
import type { Category, Phase } from "../chess/patterns";

export const SCHEMA_VERSION = 1;

interface SyncFields {
  id: string; // UUID
  createdAt: string; // ISO
  updatedAt: string; // ISO
  schemaVersion: number;
  deleted?: boolean; // soft delete, handig voor sync
}

export type GameMode = "training" | "partij";
/** Stockfish (sterkte beperkt) of Maia-2 (speelt als een mens van die rating). */
export type Opponent = "stockfish" | "maia";
export type GameStatus = "bezig" | "afgelopen";

/** Eén halve zet in een partij, met engine-informatie. */
export interface PlyRecord {
  ply: number; // 0-gebaseerd
  san: string;
  uci: string;
  color: "w" | "b";
  fenBefore: string;
  fenAfter: string;
  evalBefore?: Score; // vanuit wit (alleen bij zetten van de speler)
  book?: boolean; // theoriezet uit een oefening, niet beoordeeld
  bookEval?: boolean; // evalAfter van deze theoriezet is echt berekend
  evalAfter: Score; // vanuit wit
  bestUci?: string; // beste zet in fenBefore (alleen voor zetten van de speler)
  bestSan?: string;
  label?: Label; // alleen voor zetten van de speler
  drop?: number; // verlies winstkans (0..1, schaal van Lichess winningChances)
  accuracy?: number;
  category?: Category; // alleen bij onnauwkeurig/fout/blunder
  detail?: string;
  note?: string; // coachcommentaar bij deze zet (les-partij)
}

export interface GameRecord extends SyncFields {
  playerColor: "w" | "b";
  level: number; // (oud) Stockfish Skill Level 0..20, voor partijen van vóór de Elo-slider
  elo?: number; // sterkte van de computer in Elo
  opponent?: Opponent; // wie de zetten van de computer kiest (standaard Stockfish)
  mode: GameMode;
  status: GameStatus;
  result?: string; // "1-0", "0-1", "1/2-1/2", "*"
  endReason?: "mat" | "remise" | "opgegeven" | "afgebroken" | "doel" | "mislukt";
  goal?: "mat" | "promoveren" | "remise" | "plan"; // doel van een oefensituatie
  goalBaseline?: number; // winstkans (%) bij de start van een plan-oefening
  hints?: boolean; // hints toegestaan in een partij "Zonder hulp"
  hintsUsed?: number; // aantal stellingen waarin je een hint opvroeg
  pgn: string;
  plies: PlyRecord[];
  startFen?: string; // partij begint vanuit een stelling (oefensituatie); anders de beginstelling
  source?: string; // bv. "oefenen:italiaans:w"
  opening?: string; // naam van de variant als de partij uit een oefening komt
  accuracy?: number;
  lesson?: LessonState; // les-partij met coach
}

/** Vooraf berekend: kan de huidige planstap nu, en zo nee waarom niet. */
export interface StepStatus {
  at: number; // aantal zetten in de partij waarvoor dit berekend is
  state: "kan" | "nog-niet" | "onbereikbaar";
  move?: string; // de zet die de stap zet (SAN)
  from?: string;
  to?: string;
  reason?: string; // bij "nog-niet": wat de tegenstander dan doet
}

/** Voortgang van een les-partij. */
export interface LessonState {
  id: string;
  done: string[]; // gehaalde missies
  failed: string[]; // missies waarvan de termijn voorbij is
  bookEnd?: number; // index van de eerste zet buiten de theorie
  ready?: string[]; // missies die nu met een goede zet te halen zijn (alleen met hulp)
  endWin?: number; // winstkans (%) aan het eind van de les
  slipAt?: number[]; // zetten waarmee je de theorie verliet (blijft na terugnemen staan)
  recorded?: boolean; // voortgang (sterren) al bijgewerkt
  planShown?: boolean; // de coach heeft het plan al genoemd
  idea?: { at: number; text: string }; // buiten de theorie: idee voor je volgende zet (met hulp)
  step?: number; // aanval: index van de huidige planstap
  skipped?: string[]; // aanval: overgeslagen stappen
  allDoneAt?: number; // aanval: index van de zet waarmee de laatste stap gezet werd
  stepStatus?: StepStatus; // aanval: kan de huidige stap nu? (vooraf berekend met Stockfish)
}

export interface MistakeRecord extends SyncFields {
  gameId: string;
  ply: number;
  fenBefore: string;
  san: string;
  bestSan: string;
  bestLineSan: string[];
  refutationSan: string[]; // beste antwoord van de tegenstander na de fout
  label: Label;
  drop: number;
  category: Category;
  detail: string;
  phase: Phase;
}

/** Voortgang per oefening en kleur (id = "<oefening>:<w|b>"). */
export interface DrillRecord extends SyncFields {
  drillId: string;
  side: "w" | "b";
  attempts: number;
  perfect: number; // aantal foutloze rondes
  streak: number; // foutloze rondes op rij → sterren
  lastPracticed: string;
}

/** Herhaling van één oefenitem: een eigen fout ("fout:<id>") of een puzzel ("puzzel:<lichess-id>"). */
export interface ReviewRecord extends SyncFields {
  kind: "fout" | "puzzel";
  attempts: number;
  correct: number;
  streak: number; // keer op rij goed
  due: string; // ISO: wanneer hij weer aan de beurt is
  lastResult: "goed" | "fout";
  themes?: string[]; // voor puzzels: Lichess-thema's
}

export interface ExportFile {
  app: "schaakcoach";
  schemaVersion: number;
  exportedAt: string;
  games: GameRecord[];
  mistakes: MistakeRecord[];
  drills?: DrillRecord[];
  reviews?: ReviewRecord[];
}
