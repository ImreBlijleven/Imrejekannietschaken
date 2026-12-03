"use client";

// Spelverloop van een les-partij: theoriezetten van de tegenstander, coachcommentaar per zet en missies.
// Alle commentaar komt uit vaste teksten (lessons.ts, opening-theory.ts) en Stockfish; geen taalmodel.

import { Chess, type Square } from "chess.js";
import type { AnalysisResult } from "../chess/engine-core";
import { winPercent } from "../chess/evaluation";
import type { GameRecord, PlyRecord, StepStatus } from "../db/types";
import {
  ATTACK_AFTER,
  ATTACK_MAX,
  LESSON_MOVES,
  bookMovesAt,
  bookNoteAt,
  inBook,
  lessonFor,
  missionExpired,
  missionMet,
  type Lesson,
  type PlanStep,
} from "../training/lessons";
import { PIECE_VALUE, describeMove } from "../coach/describe";
import { analyse } from "./analysis";

export function lessonOf(g: GameRecord): Lesson | undefined {
  return g.lesson ? lessonFor(g.lesson.id) : undefined;
}

const sansOf = (plies: PlyRecord[]) => plies.map((p) => p.san);

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const currentFen = (g: GameRecord) => g.plies.at(-1)?.fenAfter ?? g.startFen ?? START_FEN;

/** "Nf3: paard van g1 naar f3, valt …" → "paard van g1 naar f3, valt …" */
const what = (fen: string, san: string) => describeMove(fen, san).replace(/^[^:]+:\s*/, "");
const addNote = (ply: PlyRecord, text: string) => (ply.note = [ply.note, text].filter(Boolean).join("\n"));

/**
 * Theoriezet voor de tegenstander, zolang de stelling in de theorie staat (ook na een andere zettenvolgorde).
 * Elke lijn is even waarschijnlijk, dus een zet die in meer lijnen voorkomt wordt vaker gekozen.
 */
export function lessonBookReply(g: GameRecord, random = Math.random): string | null {
  const lesson = lessonOf(g);
  if (!lesson || g.lesson!.bookEnd !== undefined) return null;
  const options = bookMovesAt(lesson, currentFen(g));
  const total = options.reduce((n, o) => n + o.count, 0);
  let r = random() * total;
  for (const o of options) if ((r -= o.count) < 0) return o.san;
  return options.at(-1)?.san ?? null;
}

/** De partij verlaat de theorie bij zet `index`. De eerste keer noemt de coach het plan. */
function leaveBook(g: GameRecord, lesson: Lesson, ply: PlyRecord, index: number) {
  const state = g.lesson!;
  state.bookEnd = index;
  if (!state.planShown) {
    state.planShown = true;
    addNote(ply, lesson.plan);
  }
  updateCurrentStep(g, lesson);
}

/** Is de theorie in deze stelling op? Dan verder met het plan. */
function closeBookIfDone(g: GameRecord, lesson: Lesson, ply: PlyRecord) {
  if (g.lesson!.bookEnd === undefined && bookMovesAt(lesson, ply.fenAfter).length === 0)
    leaveBook(g, lesson, ply, ply.ply + 1);
}

/** Buiten de theorie, maar deze stelling staat wel in de lesstof (transpositie)? Dan weer verder met de theorie. */
function rejoinBook(g: GameRecord, lesson: Lesson, ply: PlyRecord): boolean {
  const state = g.lesson!;
  if (state.bookEnd === undefined || !bookMovesAt(lesson, ply.fenAfter).length) return false;
  state.bookEnd = undefined;
  addNote(ply, "Terug in de theorie: deze stelling staat ook in de lesstof, via een andere zettenvolgorde.");
  return true;
}

/** Commentaar bij een zet van de tegenstander. */
export function lessonAfterOpponentPly(g: GameRecord, ply: PlyRecord) {
  const lesson = lessonOf(g);
  if (!lesson) return;
  const state = g.lesson!;
  if (state.bookEnd === undefined) {
    const note = bookNoteAt(lesson, ply.fenBefore, ply.san);
    if (note) ply.note = note;
    else if (!inBook(lesson, ply.fenAfter)) {
      // Kan alleen als de tegenstander zelf de theorie verlaat (niet in een les); dan gewoon uitleggen.
      ply.note = `${what(ply.fenBefore, ply.san)}.`;
      leaveBook(g, lesson, ply, ply.ply);
      return;
    }
    closeBookIfDone(g, lesson, ply);
    return;
  }
  if (rejoinBook(g, lesson, ply)) return;
  // Buiten de theorie: zeg wat de zet doet (vaste regels, geen taalmodel).
  ply.note = `${what(ply.fenBefore, ply.san).replace(/^./, (c) => c.toUpperCase())}.`;
  lessonDropImpossibleSteps(g, ply); // bv. de tegenstander slaat het paard dat naar e5 moest
}

/**
 * Commentaar bij jouw zet (al beoordeeld door Stockfish) en de stand van de missies. Geeft `deviated: true` als je
 * de theorie verliet met een zet die niet goed is (met hulp pauzeert de partij dan, zodat je kunt terugnemen).
 */
export function lessonAfterPlayerPly(g: GameRecord, ply: PlyRecord): { deviated: boolean } {
  const lesson = lessonOf(g);
  if (!lesson) return { deviated: false };
  const state = g.lesson!;
  let deviated = false;
  const good = ply.label === "beste" || ply.label === "goed";
  if (state.bookEnd === undefined) {
    const book = bookMovesAt(lesson, ply.fenBefore).map((b) => b.san);
    if (book.includes(ply.san)) {
      ply.note = bookNoteAt(lesson, ply.fenBefore, ply.san) ?? "Theorie.";
      closeBookIfDone(g, lesson, ply);
    } else if (inBook(lesson, ply.fenAfter)) {
      // Andere zettenvolgorde naar een stelling uit de lesstof: geen afwijking.
      ply.note = "Andere zettenvolgorde, zelfde theorie: deze stelling staat ook in de lesstof.";
      closeBookIfDone(g, lesson, ply);
    } else {
      const usual = book[0];
      const why = usual ? bookNoteAt(lesson, ply.fenBefore, usual) : undefined;
      // Een goede zet buiten de lesstof is geen fout: dan geen pauze, wel de gebruikelijke zet erbij.
      deviated = !good;
      if (!good) state.slipAt = [...new Set([...(state.slipAt ?? []), ply.ply])];
      ply.note = `${good ? "Buiten de lesstof, maar volgens Stockfish ook goed." : "Je verlaat de theorie."}${
        usual ? ` In deze les is ${book.join(" of ")} gebruikelijk.${why ? ` ${usual}: ${why}` : ""}` : ""
      }`;
      leaveBook(g, lesson, ply, ply.ply);
    }
  } else if (!rejoinBook(g, lesson, ply) && !good && ply.bestSan) {
    // Buiten de theorie: bij een zwakke zet zegt de coach wat beter was en waarom.
    ply.note = `Beter was ${ply.bestSan}: ${what(ply.fenBefore, ply.bestSan)}.`;
  }

  // Missies: gehaald, of termijn voorbij.
  const moveNumber = Number(ply.fenBefore.split(" ")[5]);
  const sans = sansOf(g.plies.slice(0, ply.ply + 1));
  const startWhite = (g.plies[0]?.color ?? "w") === "w";
  for (const m of lesson.missions) {
    if (state.done.includes(m.id) || state.failed.includes(m.id)) continue;
    if (missionMet(m, ply.fenAfter, g.playerColor, sans, startWhite)) {
      state.done.push(m.id);
      ply.note = [ply.note, `Missie gehaald: ${m.text.split(",")[0].toLowerCase()}.`].filter(Boolean).join("\n");
    } else if (missionExpired(m, moveNumber)) state.failed.push(m.id);
  }
  state.ready = [];

  // Aanval: welke planstappen zijn nu gezet?
  if (lesson.steps && state.bookEnd !== undefined && ply.ply >= state.bookEnd) {
    const steps = lesson.steps;
    for (const [i, step] of steps.entries()) {
      if (state.done.includes(step.id) || state.skipped?.includes(step.id)) continue;
      if (!missionMet(step, ply.fenAfter, g.playerColor, sans, startWhite)) continue;
      state.done.push(step.id);
      // Een latere stap met hetzelfde stuk (dame naar h3) betekent dat de tussenstap (f3) niet meer nodig is.
      for (const earlier of steps.slice(0, i))
        if (
          earlier.check.kind === "stuk-op" &&
          step.check.kind === "stuk-op" &&
          earlier.check.piece === step.check.piece &&
          !state.done.includes(earlier.id)
        )
          state.done.push(earlier.id);
      ply.note = [ply.note, `Stap gezet: ${step.text.split(":")[0].toLowerCase()}.`].filter(Boolean).join("\n");
    }
    updateCurrentStep(g, lesson);
    if (state.step === undefined && state.allDoneAt === undefined) {
      state.allDoneAt = ply.ply;
      if (lesson.finale) ply.note = [ply.note, lesson.finale].join("\n");
    }
  }
  lessonDropImpossibleSteps(g, ply);
  state.stepStatus = undefined;
  return { deviated };
}

/** Huidige planstap = de eerste die nog niet gezet of overgeslagen is (undefined = alles klaar). */
function updateCurrentStep(g: GameRecord, lesson: Lesson) {
  const state = g.lesson!;
  const i = (lesson.steps ?? []).findIndex((st) => !state.done.includes(st.id) && !state.skipped?.includes(st.id));
  state.step = i < 0 ? undefined : i;
}

/** De huidige planstap overslaan (als hij in deze partij niet meer past). */
export function lessonSkipStep(g: GameRecord) {
  const lesson = lessonOf(g);
  const state = g.lesson;
  if (!lesson?.steps || !state || state.step === undefined) return;
  state.skipped = [...(state.skipped ?? []), lesson.steps[state.step].id];
  updateCurrentStep(g, lesson);
  if (state.step === undefined && state.allDoneAt === undefined) state.allDoneAt = g.plies.length - 1;
  state.stepStatus = undefined;
}

/** Materiaalbalans (pion = 1) vanuit `side`. */
function material(fen: string, side: "w" | "b"): number {
  let sum = 0;
  for (const p of new Chess(fen).board().flat())
    if (p && p.type !== "k") sum += (p.color === side ? 1 : -1) * PIECE_VALUE[p.type];
  return sum;
}

/**
 * Kan deze stap in deze partij nog? Niet meer als het stuk er niet meer is (paard geruild), of als de pion
 * voor "pion-op" niet meer op die lijn achter het doelveld staat.
 */
function stepStillPossible(step: PlanStep, fen: string, side: "w" | "b"): boolean {
  const board = new Chess(fen).board().flat();
  const c = step.check;
  if (c.kind === "stuk-op") return board.some((p) => p && p.color === side && p.type === c.piece);
  if (c.kind === "pion-op") {
    const rank = Number(c.square[1]);
    return board.some(
      (p) =>
        p &&
        p.color === side &&
        p.type === "p" &&
        p.square[0] === c.square[0] &&
        (side === "w" ? Number(p.square[1]) <= rank : Number(p.square[1]) >= rank),
    );
  }
  return true;
}

/** Stappen die niet meer kunnen vervallen, met een zin van de coach. */
export function lessonDropImpossibleSteps(g: GameRecord, ply: PlyRecord) {
  const lesson = lessonOf(g);
  const state = g.lesson;
  if (!lesson?.steps || !state || state.bookEnd === undefined) return;
  for (const st of lesson.steps) {
    if (state.done.includes(st.id) || state.skipped?.includes(st.id)) continue;
    if (stepStillPossible(st, ply.fenAfter, g.playerColor)) continue;
    state.skipped = [...(state.skipped ?? []), st.id];
    ply.note = [ply.note, `Stap vervalt: ${st.text.split(":")[0].toLowerCase()} kan in deze partij niet meer.`]
      .filter(Boolean)
      .join("\n");
  }
  updateCurrentStep(g, lesson);
  if (state.step === undefined && state.allDoneAt === undefined) state.allDoneAt = ply.ply;
}

/**
 * Route in twee zetten voor een stuk dat het doelveld nog niet in één zet haalt (alsof jij twee keer achter elkaar
 * zet). Alleen een wegwijzer: of de tussenzet veilig is, rekent de coach vooraf uit als het zover is.
 */
function twoMoveRoute(step: PlanStep, fen: string, side: "w" | "b"): Partial<StepStatus> {
  if (step.check.kind === "pion-op") {
    // Pion geblokkeerd: zeg welk veld eerst vrij moet.
    const target = step.check.square;
    const file = target[0];
    const dir = side === "w" ? 1 : -1;
    const board = new Chess(fen);
    for (let r = Number(target[1]) - dir; r >= 1 && r <= 8; r -= dir) {
      const sq = `${file}${r}` as Square;
      const p = board.get(sq);
      if (p?.type === "p" && p.color === side) {
        for (let k = r + dir; k !== Number(target[1]) + dir; k += dir) {
          const between = `${file}${k}` as Square;
          if (board.get(between)) return { reason: `Er staat nog een stuk op ${between}; maak dat veld eerst vrij.` };
        }
        break;
      }
    }
    return {};
  }
  if (step.check.kind !== "stuk-op") return {};
  const { piece, squares } = step.check;
  const chess = new Chess(fen);
  for (const m1 of chess.moves({ verbose: true })) {
    if (m1.piece !== piece) continue;
    const c = new Chess(fen);
    c.move(m1.san);
    // Zelfde kant nog een keer aan zet (geen en-passantveld).
    const parts = c.fen().split(" ");
    parts[1] = side;
    parts[3] = "-";
    let again: Chess;
    try {
      again = new Chess(parts.join(" "));
    } catch {
      continue;
    }
    const m2 = again.moves({ verbose: true }).find((m) => m.from === m1.to && squares.includes(m.to));
    if (m2) return { from: m1.from, to: m1.to, reason: `Bijvoorbeeld via ${m1.to}: eerst ${m1.san}, dan ${m2.san}.` };
  }
  return {};
}

/** Marge (procentpunten winstkans) waarbinnen een planzet nog "goed" is ten opzichte van de beste zet. */
const STEP_MARGIN = 6;

/**
 * Vooraf: kan de huidige planstap nu? We zoeken legale zetten die de stap zetten en laten Stockfish ze
 * vergelijken met de beste zet. Kost materiaal of stelling, dan zeggen we wat de tegenstander dan doet.
 */
export async function lessonStepStatus(g: GameRecord): Promise<void> {
  const lesson = lessonOf(g);
  const state = g.lesson;
  if (!lesson?.steps || !state || state.bookEnd === undefined || state.step === undefined) return;
  const at = g.plies.length;
  const chess = new Chess(g.plies.at(-1)?.fenAfter ?? g.startFen);
  if (chess.turn() !== g.playerColor || chess.isGameOver()) return;
  const step = lesson.steps[state.step];
  const fen = chess.fen();
  const sans = sansOf(g.plies);
  const startWhite = (g.plies[0]?.color ?? "w") === "w";
  const cands = chess.moves({ verbose: true }).filter((m) => {
    const c = new Chess(fen);
    c.move(m.san);
    return missionMet(step, c.fen(), g.playerColor, [...sans, m.san], startWhite);
  });
  if (!cands.length) {
    state.stepStatus = { at, state: "onbereikbaar", ...twoMoveRoute(step, fen, g.playerColor) };
    return;
  }
  const best = await analyse(fen, 3);
  const bestPct = winPercent(best.lines[0]?.score ?? { cp: 0 }, g.playerColor);
  let firstBad: { san: string; from: string; to: string; reason: string } | null = null;
  for (const m of cands.slice(0, 3)) {
    const c = new Chess(fen);
    c.move(m.san);
    const a = await analyse(c.fen(), 1);
    const pct = winPercent(a.lines[0]?.score ?? { cp: 0 }, g.playerColor);
    if (bestPct - pct <= STEP_MARGIN) {
      state.stepStatus = { at, state: "kan", move: m.san, from: m.from, to: m.to };
      return;
    }
    if (!firstBad) {
      const pv = a.lines[0]?.pv ?? [];
      let reason = "Volgens Stockfish sta je daarna duidelijk slechter.";
      if (pv.length) {
        const r = new Chess(c.fen());
        try {
          const first = r.move({ from: pv[0].slice(0, 2), to: pv[0].slice(2, 4), promotion: pv[0][4] });
          // Materiaal na een paar zetten van de variant: echt verlies of alleen een slechtere stelling?
          for (const u of pv.slice(1, 4)) r.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
          const lost = material(fen, g.playerColor) - material(r.fen(), g.playerColor);
          reason = `Na ${m.san} speelt de tegenstander ${first.san}${
            lost >= 1 ? ` en verlies je materiaal` : `; Stockfish vindt je stelling daarna duidelijk minder`
          }.`;
        } catch {
          /* variant niet na te spelen; algemene reden houden */
        }
      }
      firstBad = { san: m.san, from: m.from, to: m.to, reason };
    }
  }
  state.stepStatus = {
    at,
    state: "nog-niet",
    move: firstBad!.san,
    from: firstBad!.from,
    to: firstBad!.to,
    reason: firstBad!.reason,
  };
}

/**
 * Met hulp: welke open missies kun je nu halen met een zet die Stockfish (bijna) even goed vindt als de beste?
 * Zo wijst de coach op het plan zonder de zet voor te zeggen.
 */
export function lessonReadyMissions(g: GameRecord, fen: string, analysis: AnalysisResult) {
  const lesson = lessonOf(g);
  if (!lesson || g.lesson!.bookEnd === undefined) return;
  const best = analysis.lines[0];
  if (!best) return;
  const bestPct = winPercent(best.score, g.playerColor);
  const sans = sansOf(g.plies);
  const startWhite = (g.plies[0]?.color ?? "w") === "w";
  const ready: string[] = [];
  for (const m of lesson.missions) {
    if (g.lesson!.done.includes(m.id) || g.lesson!.failed.includes(m.id)) continue;
    for (const line of analysis.lines) {
      if (bestPct - winPercent(line.score, g.playerColor) > 5) continue;
      const c = new Chess(fen);
      let san: string;
      try {
        san = c.move({ from: line.pv[0].slice(0, 2), to: line.pv[0].slice(2, 4), promotion: line.pv[0][4] }).san;
      } catch {
        continue;
      }
      if (missionMet(m, c.fen(), g.playerColor, [...sans, san], startWhite)) {
        ready.push(m.id);
        break;
      }
    }
  }
  g.lesson!.ready = ready;
}

/** Na genoeg eigen zetten buiten de theorie is de les klaar. Geeft true als de les nu afgelopen is. */
export function lessonFinished(g: GameRecord): boolean {
  const lesson = lessonOf(g);
  const end = g.lesson?.bookEnd;
  if (!lesson || end === undefined) return false;
  const own = g.plies.filter((p) => p.ply >= end && p.color === g.playerColor).length;
  if (lesson.steps) {
    // Aanval: klaar na ATTACK_AFTER eigen zetten nadat de opstelling staat, of na ATTACK_MAX zetten.
    const doneAt = g.lesson!.allDoneAt;
    const after = doneAt === undefined ? 0 : g.plies.filter((p) => p.ply > doneAt && p.color === g.playerColor).length;
    if (after < ATTACK_AFTER && own < ATTACK_MAX) return false;
    for (const st of lesson.steps) if (!g.lesson!.done.includes(st.id)) g.lesson!.failed.push(st.id);
    return true;
  }
  if (own < LESSON_MOVES) return false;
  // Missies zonder termijn die niet gehaald zijn, tellen nu als gemist.
  for (const m of lesson.missions)
    if (!g.lesson!.done.includes(m.id) && !g.lesson!.failed.includes(m.id)) g.lesson!.failed.push(m.id);
  return true;
}

/** Na terugnemen: theoriestand, commentaar en missies opnieuw opbouwen uit de overgebleven zetten. */
export function lessonReplay(g: GameRecord) {
  if (!lessonOf(g)) return;
  const prev = g.lesson!;
  g.lesson = { id: prev.id, done: [], failed: [], skipped: prev.skipped, slipAt: prev.slipAt, recorded: prev.recorded };
  const plies = g.plies;
  g.plies = [];
  for (const p of plies) {
    g.plies.push(p);
    p.note = undefined;
    if (p.color === g.playerColor) lessonAfterPlayerPly(g, p);
    else lessonAfterOpponentPly(g, p);
  }
}
