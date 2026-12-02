"use client";

// Spelverloop van een les-partij: theoriezetten van de tegenstander, coachcommentaar per zet en missies.
// Alle commentaar komt uit vaste teksten (lessons.ts, opening-theory.ts) en Stockfish; geen taalmodel.

import { Chess } from "chess.js";
import type { AnalysisResult } from "../chess/engine-core";
import { winPercent } from "../chess/evaluation";
import type { GameRecord, PlyRecord } from "../db/types";
import {
  LESSON_MOVES,
  bookNote,
  lessonBookMoves,
  lessonFor,
  lessonLines,
  missionExpired,
  missionMet,
  type Lesson,
} from "../training/lessons";
import { pickBookMove } from "../training/tree";

export function lessonOf(g: GameRecord): Lesson | undefined {
  return g.lesson ? lessonFor(g.lesson.id) : undefined;
}

const sansOf = (plies: PlyRecord[]) => plies.map((p) => p.san);

/** Theoriezet voor de tegenstander, zolang de partij nog in de theorie zit. */
export function lessonBookReply(g: GameRecord): string | null {
  const lesson = lessonOf(g);
  if (!lesson || g.lesson!.bookEnd !== undefined) return null;
  return pickBookMove(lessonLines(lesson), sansOf(g.plies));
}

/** Is de theorie na deze zetten op? Dan markeren we het einde en geeft de coach het plan. */
function closeBookIfDone(g: GameRecord, lesson: Lesson, ply: PlyRecord) {
  if (g.lesson!.bookEnd !== undefined) return;
  if (lessonBookMoves(lesson, sansOf(g.plies)).length === 0) {
    g.lesson!.bookEnd = g.plies.length;
    ply.note = [ply.note, lesson.plan].filter(Boolean).join("\n");
  }
}

/** Commentaar bij een zet van de tegenstander. */
export function lessonAfterOpponentPly(g: GameRecord, ply: PlyRecord) {
  const lesson = lessonOf(g);
  if (!lesson || g.lesson!.bookEnd !== undefined) return;
  const note = bookNote(lesson, sansOf(g.plies.slice(0, ply.ply + 1)));
  if (note) ply.note = note;
  closeBookIfDone(g, lesson, ply);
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
  if (state.bookEnd === undefined) {
    const before = sansOf(g.plies.slice(0, ply.ply));
    const book = lessonBookMoves(lesson, before);
    if (book.includes(ply.san)) {
      ply.note = bookNote(lesson, [...before, ply.san]) ?? "Theorie.";
    } else if (book.length) {
      state.bookEnd = ply.ply;
      const usual = book[0];
      const why = bookNote(lesson, [...before, usual]);
      // Een goede zet buiten de lesstof is geen fout: dan geen pauze, wel de gebruikelijke zet erbij.
      const good = ply.label === "beste" || ply.label === "goed";
      deviated = !good;
      ply.note = [
        `${good ? "Buiten de lesstof, maar volgens Stockfish ook goed." : "Je verlaat de theorie."} In deze les is ${book.join(" of ")} gebruikelijk.${why ? ` ${usual}: ${why}` : ""}`,
        lesson.plan,
      ].join("\n");
    }
    closeBookIfDone(g, lesson, ply);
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
  return { deviated };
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
  if (own < LESSON_MOVES) return false;
  // Missies zonder termijn die niet gehaald zijn, tellen nu als gemist.
  for (const m of lesson.missions)
    if (!g.lesson!.done.includes(m.id) && !g.lesson!.failed.includes(m.id)) g.lesson!.failed.push(m.id);
  return true;
}

/** Na terugnemen: theoriestand, commentaar en missies opnieuw opbouwen uit de overgebleven zetten. */
export function lessonReplay(g: GameRecord) {
  if (!lessonOf(g)) return;
  g.lesson = { id: g.lesson!.id, done: [], failed: [] };
  const plies = g.plies;
  g.plies = [];
  for (const p of plies) {
    g.plies.push(p);
    p.note = undefined;
    if (p.color === g.playerColor) lessonAfterPlayerPly(g, p);
    else lessonAfterOpponentPly(g, p);
  }
}
