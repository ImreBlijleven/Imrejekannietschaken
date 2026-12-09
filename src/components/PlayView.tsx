"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Chessboard, type Arrow } from "react-chessboard";
import { Check, ChevronLeft, ChevronRight, Circle, Flag, Lightbulb, LoaderCircle, Undo2, X } from "lucide-react";
import { getRepository } from "@/lib/db/dexie-repository";
import type { GameMode, GameRecord, Opponent, PlyRecord } from "@/lib/db/types";
import {
  applyMove,
  biggestMistakes,
  chessFromPlies,
  evaluatePlayerPly,
  finalize,
  finishIfOver,
  newGame,
  opponentMove,
  outcome,
  resultText,
  strengthName,
  survivedMoves,
} from "@/lib/client/game-flow";
import { analyse, buildFacts } from "@/lib/client/analysis";
import { CATEGORY_TEXT } from "@/lib/chess/patterns";
import { uciLineToSan, uciToMove } from "@/lib/chess/uci";
import { buildHints, type Hints } from "@/lib/training/hints";
import { LESSON_MOVES, bookMovesAt, bookNoteAt, variationByPosition } from "@/lib/training/lessons";
import { OPENINGS, PLAN_MOVES, SURVIVE_MOVES } from "@/lib/training/drills";
import {
  lessonAfterOpponentPly,
  lessonAfterPlayerPly,
  lessonBookReply,
  lessonOf,
  lessonReadyMissions,
  lessonSkipStep,
  lessonStepStatus,
  lessonReplay,
} from "@/lib/client/lesson-flow";
import { CoachChat } from "./CoachChat";
import { EloPicker, useStoredElo } from "./EloPicker";
import { OpponentPicker, useOpponentPreparation, useStoredOpponent } from "./OpponentPicker";
import { EvalBar, evalAt } from "./EvalBar";
import { HintButton, HintText, hintBoard } from "./Hint";
import { DrawButton, useArrowDrawing } from "./ArrowDrawing";
import { EvalGraph } from "./EvalGraph";
import { MoveFeedback } from "./MoveFeedback";
import { LABEL_STYLE, MoveList, moveNumber } from "./MoveList";
import { BOARD_STYLE, Button, IconButton, KEYS, Segmented, Switch, useKeyShortcuts } from "./ui";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const plyName = (p: PlyRecord) => `${moveNumber(p)}${p.color === "w" ? "." : "..."} ${p.san}`;

/* ───────────────────────── Nieuwe partij ───────────────────────── */

function Setup({
  onStart,
  ongoing,
  onResume,
}: {
  onStart: (c: "w" | "b", elo: number, mode: GameMode, hints: boolean, opponent: Opponent) => void;
  ongoing: GameRecord | null;
  onResume: () => void;
}) {
  const [color, setColor] = useState<"w" | "b" | "random">("w");
  const [elo, setElo] = useStoredElo();
  const [mode, setMode] = useState<GameMode>("training");
  const [opponent, setOpponent] = useStoredOpponent();
  const prep = useOpponentPreparation();
  const [allowHints, setAllowHints] = useState(false);

  return (
    <div className="mx-auto max-w-lg space-y-8 pt-2 sm:pt-6">
      {ongoing && (
        <button
          onClick={onResume}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl bg-[var(--accent-soft)] px-4 text-left"
        >
          <span>
            <span className="block font-semibold">Verder spelen</span>
            <span className="num block text-sm text-[var(--muted)]">
              {strengthName(ongoing)} · zet {Math.ceil(ongoing.plies.length / 2)}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </button>
      )}

      <h1 className="text-3xl font-bold tracking-tight">Nieuwe partij</h1>

      <Segmented
        label="Kleur"
        value={color}
        onChange={setColor}
        options={[
          { value: "w", label: "Wit" },
          { value: "b", label: "Zwart" },
          { value: "random", label: "Willekeurig" },
        ]}
      />

      <OpponentPicker value={opponent} onChange={setOpponent} />

      <EloPicker elo={elo} onChange={setElo} />

      <Segmented
        label="Modus"
        value={mode}
        onChange={setMode}
        options={[
          { value: "training", label: "Met hulp" },
          { value: "partij", label: "Zonder hulp" },
        ]}
      />
      {mode === "partij" && (
        <div className="-mt-6">
          <Switch checked={allowHints} onChange={setAllowHints}>
            <Lightbulb className="size-4 text-[var(--muted)]" aria-hidden />
            Hints toestaan
          </Switch>
        </div>
      )}

      <Button
        variant="primary"
        block
        className="min-h-14 text-base"
        disabled={prep.busy}
        onClick={async () => {
          if (!(await prep.prepare(opponent))) return;
          onStart(
            color === "random" ? (Math.random() < 0.5 ? "w" : "b") : color,
            elo,
            mode,
            mode === "partij" && allowHints,
            opponent,
          );
        }}
      >
        {prep.busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />} Start
      </Button>
      {prep.status}
    </div>
  );
}

/* ───────────────────────── Samenvatting na de partij ───────────────────────── */

function Summary({
  game,
  selected,
  onSelect,
  onNew,
}: {
  game: GameRecord;
  selected: number | null;
  onSelect: (ply: number) => void;
  onNew: () => void;
}) {
  const mine = game.plies.filter((p) => p.color === game.playerColor);
  const count = (l: string) => mine.filter((p) => p.label === l).length;
  const top = biggestMistakes(game, 3);
  const o = outcome(game);
  const errors = count("blunder") + count("fout") + count("onnauwkeurig");
  return (
    <section className="space-y-4 pb-2" aria-label="Uitslag">
      <div className="flex items-end justify-between gap-3">
        <h1 className={`text-3xl font-bold tracking-tight ${o === "gewonnen" ? "text-good" : ""}`}>
          {resultText(game)}
        </h1>
        {game.accuracy !== undefined && (
          <p className="num text-3xl font-bold" title="Nauwkeurigheid">
            {game.accuracy.toFixed(0)}%
          </p>
        )}
      </div>
      <p className="num flex flex-wrap gap-x-4 text-sm">
        {errors === 0 ? (
          <span className="text-good">Foutloos</span>
        ) : (
          <>
            {count("blunder") > 0 && <span className="text-blunder">{count("blunder")} ??</span>}
            {count("fout") > 0 && <span className="text-mistake">{count("fout")} ?</span>}
            {count("onnauwkeurig") > 0 && <span className="text-inaccuracy">{count("onnauwkeurig")} ?!</span>}
          </>
        )}
        {(game.hintsUsed ?? 0) > 0 && (
          <span className="flex items-center gap-1 text-[var(--muted)]">
            <Lightbulb className="size-3.5" aria-hidden />
            {game.hintsUsed} {game.hintsUsed === 1 ? "hint" : "hints"}
          </span>
        )}
      </p>
      <EvalGraph plies={game.plies} playerColor={game.playerColor} selected={selected} onSelect={onSelect} />
      {top.length > 0 && (
        <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {top.map((m) => (
            <li key={m.ply}>
              <button
                onClick={() => onSelect(m.ply)}
                className="flex min-h-12 w-full items-center gap-3 px-1 text-left text-sm"
              >
                <span className={`w-6 shrink-0 font-bold ${LABEL_STYLE[m.label!].cls}`}>
                  {LABEL_STYLE[m.label!].icon}
                </span>
                <span className="san">{plyName(m)}</span>
                <span className="min-w-0 flex-1 truncate text-[var(--muted)]">{CATEGORY_TEXT[m.category!]}</span>
                <ChevronRight className="size-4 shrink-0 text-[var(--muted)]" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="primary" block className="min-h-14 text-base" onClick={onNew}>
        Nieuwe partij
      </Button>
    </section>
  );
}

/* ───────────────────────── Les-partij: coach boven het bord, plan eronder ───────────────────────── */

/**
 * Coach boven het bord, in een vak met vaste hoogte (scrollbaar bij lange tekst), zodat het bord nooit verspringt
 * en je het plan leest zonder van het bord weg te scrollen.
 * Volgorde: de huidige planstap (aanval) → het idee van je volgende theoriezet → het laatste commentaar.
 */
function CoachStrip({
  game,
  focus,
  live,
  onSkip,
}: {
  game: GameRecord;
  focus: PlyRecord | null;
  live: boolean; // jij aan zet in de lopende partij
  onSkip: () => void;
}) {
  const lesson = lessonOf(game)!;
  const state = game.lesson!;
  const help = game.mode === "training";
  const step = lesson.steps && state.step !== undefined ? lesson.steps[state.step] : undefined;
  const status = state.stepStatus?.at === game.plies.length ? state.stepStatus : undefined;
  const played = game.plies.map((p) => p.san);
  const fenNow = game.plies.at(-1)?.fenAfter ?? game.startFen ?? START_FEN;
  const nextBook = live && help && state.bookEnd === undefined ? bookMovesAt(lesson, fenNow) : [];
  const nextIdea = nextBook.length ? bookNoteAt(lesson, fenNow, nextBook[0].san) : undefined;
  // Buiten de theorie: idee voor je volgende zet (vaste regels op basis van de beste zet van Stockfish).
  const freeIdea = live && help && state.idea?.at === game.plies.length ? state.idea.text : undefined;
  const drill = lesson.kind === "opening" ? OPENINGS.find((o) => o.id === lesson.opening) : undefined;
  const upto = focus ? focus.ply + 1 : played.length;
  const fens = [game.plies[0]?.fenBefore ?? START_FEN, ...game.plies.slice(0, upto).map((p) => p.fenAfter)];
  const variation = drill ? variationByPosition(drill, fens) : null;
  // Commentaar: bij een geselecteerde zet die zet; anders je laatste zet en het antwoord daarop.
  const lastOwn = [...game.plies].reverse().find((p) => p.color === game.playerColor);
  const notes = (
    focus ? [focus] : game.plies.filter((p) => p.note && (lastOwn ? p.ply >= lastOwn.ply : true)).slice(-2)
  ).filter((p) => p.note);

  let body: React.ReactNode = null;
  let more: React.ReactNode = null;
  if (live && !focus && step) {
    const statusText =
      help && status ? (
        status.state === "kan" ? (
          <span className="font-medium text-good">Kan nu.</span>
        ) : status.state === "nog-niet" ? (
          <>
            <span className="font-medium text-mistake">Nog niet. </span>
            {status.reason} Zoek eerst een voorbereidende zet.
          </>
        ) : (
          <>
            <span className="font-medium text-[var(--muted)]">Nog niet bereikbaar. </span>
            {status.reason ?? "Maak eerst de weg vrij."}
          </>
        )
      ) : null;
    body = (
      <>
        <p className="font-semibold">
          <span className="num font-normal text-[var(--muted)]">
            Stap {state.step! + 1}/{lesson.steps!.length} ·{" "}
          </span>
          {step.text}
        </p>
        {statusText && <p className="text-pretty">{statusText}</p>}
      </>
    );
    more = (
      <>
        <p className="text-pretty">{step.why}</p>
        {freeIdea && <p className="text-pretty">Idee: {freeIdea}</p>}
        {notes.map((p) => (
          <p key={p.ply} className="text-pretty text-[var(--muted)]">
            <span className="san mr-1.5 font-semibold">{plyName(p)}</span>
            {p.note!.replaceAll("\n", " ")}
          </p>
        ))}
        <button
          onClick={onSkip}
          className="min-h-11 text-[var(--muted)] underline-offset-2 hover:text-[var(--fg)] hover:underline"
        >
          Past niet meer? Sla deze stap over
        </button>
      </>
    );
  } else if (live && !focus && (nextIdea || freeIdea)) {
    const last = notes.at(-1);
    body = (
      <p className="text-pretty">
        <span className="font-semibold">{nextIdea ? "Jouw zet: " : "Idee: "}</span>
        {nextIdea ?? freeIdea}
      </p>
    );
    if (last)
      more = (
        <p className="text-pretty text-[var(--muted)]">
          <span className="san mr-1.5 font-semibold">{plyName(last)}</span>
          {last.note!.replaceAll("\n", " ")}
        </p>
      );
  } else if (notes.length) {
    const lines = notes.flatMap((p) => p.note!.split("\n").map((line, i) => ({ p, line, first: i === 0 })));
    body = (
      <p className="text-pretty">
        <span className="san mr-1.5 font-semibold">{plyName(lines[0].p)}</span>
        {lines[0].line}
      </p>
    );
    if (lines.length > 1)
      more = lines.slice(1).map(({ p, line, first }, i) => (
        <p key={i} className="text-pretty">
          {first && <span className="san mr-1.5 font-semibold">{plyName(p)}</span>}
          {line}
        </p>
      ));
  }
  // Vaste hoogte: het bord eronder verspringt nooit. Langere tekst scroll je binnen dit vak; bij elke nieuwe
  // stelling begint het vak weer bovenaan (key).
  return (
    <section
      key={`${game.plies.length}:${focus?.ply ?? "live"}`}
      aria-label="Uitleg van de coach"
      aria-live="polite"
      tabIndex={0}
      className="h-28 space-y-1 overflow-y-auto overscroll-contain rounded-lg bg-[var(--panel)] px-3 py-2 text-[15px] leading-snug"
    >
      {variation && <p className="truncate text-sm font-medium text-[var(--accent)]">{variation}</p>}
      {body}
      {more}
    </section>
  );
}

/** Onder het bord, bij een aanval: de stappen van het plan met hun stand. */
function PlanList({ game }: { game: GameRecord }) {
  const lesson = lessonOf(game)!;
  const state = game.lesson!;
  if (!lesson.steps) return null;
  return (
    <ol className="space-y-1.5 px-1" aria-label="Plan">
      {lesson.steps.map((st, i) => {
        const done = state.done.includes(st.id);
        const missed = state.skipped?.includes(st.id) || state.failed.includes(st.id);
        const current = state.step === i && game.status === "bezig";
        return (
          <li key={st.id} className={`flex items-start gap-2 text-sm ${current ? "font-semibold" : ""}`}>
            {done ? (
              <Check className="mt-0.5 size-4 shrink-0 text-good" aria-label="Gezet" />
            ) : missed ? (
              <X className="mt-0.5 size-4 shrink-0 text-[var(--muted)]" aria-label="Niet gezet" />
            ) : (
              <Circle
                className={`mt-0.5 size-4 shrink-0 ${current ? "fill-[var(--accent)] text-[var(--accent)]" : "text-[var(--muted)]"}`}
                aria-label={current ? "Huidige stap" : "Nog te doen"}
              />
            )}
            <span className={`min-w-0 flex-1 ${missed ? "text-[var(--muted)] line-through" : ""}`}>{st.text}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ───────────────────────── Speelscherm ───────────────────────── */

export function PlayView() {
  const repo = useMemo(() => getRepository(), []);
  const gameRef = useRef<GameRecord | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<GameRecord | null>(null);
  const [ongoing, setOngoing] = useState<GameRecord | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState<"" | "beoordelen" | "computer">("");
  // Hint voor de stelling na `at` halve zetten: idee → stuk → zet (op basis van de beste zet van Stockfish).
  const [hint, setHint] = useState<{ at: number; level: number; hints: Hints | null; loading: boolean }>({
    at: -1,
    level: 0,
    hints: null,
    loading: false,
  });
  // Eigen pijlen en ringen; horen bij de getoonde stelling en verdwijnen na een zet.
  const draw = useArrowDrawing(`${game?.id ?? ""}:${game?.plies.length ?? 0}:${selected ?? "live"}`);
  const [waitForContinue, setWaitForContinue] = useState(false);
  const [moveFrom, setMoveFrom] = useState<string | null>(null); // tik-om-te-zetten: gekozen stuk

  // Na afloop: terug naar boven, waar de samenvatting staat.
  const finishedNow = game?.status === "afgelopen";
  useEffect(() => {
    if (finishedNow) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [finishedNow]);

  const commit = useCallback(async () => {
    const g = gameRef.current;
    if (!g) return;
    // Opening leren: zodra de theorie voorbij is één keer de voortgang (sterren) bijwerken.
    const ls = g.lesson;
    if (ls && ls.bookEnd !== undefined && !ls.recorded && lessonOf(g)?.kind === "opening") {
      ls.recorded = true;
      await repo.recordDrill(ls.id, g.playerColor, ls.slipAt?.length ?? 0);
    }
    setGame({ ...g, plies: [...g.plies] });
    await repo.saveGame(g);
  }, [repo]);

  const runOpponent = useCallback(async () => {
    const g = gameRef.current;
    if (!g || g.status !== "bezig") return;
    const chess = chessFromPlies(g.plies, g.startFen);
    if (chess.turn() === g.playerColor) return;
    setBusy("computer");
    // Les-partij: zolang de theorie loopt speelt de tegenstander een theoriezet.
    const book = lessonBookReply(g);
    if (book) await new Promise((r) => setTimeout(r, 400));
    const mv = book ?? (await opponentMove(chess.fen(), g.elo ?? 1320 + g.level * 90, g.opponent));
    if (gameRef.current !== g) return; // partij is intussen gewisseld
    const ply = mv ? applyMove(g, mv) : null;
    if (ply) {
      lessonAfterOpponentPly(g, ply);
      const res = await analyse(ply.fenAfter, 3); // ook de 'voor'-analyse van de volgende spelerszet
      ply.evalAfter = res.lines[0]?.score ?? { cp: 0 };
      if (g.mode === "training") {
        lessonReadyMissions(g, ply.fenAfter, res);
        // Buiten de theorie: een idee voor je volgende zet, zoals de eerste hint (niet de zet zelf).
        if (g.lesson && g.lesson.bookEnd !== undefined && res.bestMove && g.status === "bezig") {
          const san = uciLineToSan(ply.fenAfter, [res.bestMove], 1)[0];
          if (san)
            g.lesson.idea = { at: g.plies.length, text: buildHints(ply.fenAfter, san, res.lines[0]?.score).idea };
        }
        setBusy("computer");
        await lessonStepStatus(g); // vooraf: kan de volgende planstap?
      }
    }
    finishIfOver(g);
    setBusy("");
    await commit();
  }, [commit]);

  const afterPlayerMove = useCallback(
    async (ply: PlyRecord) => {
      const g = gameRef.current;
      if (!g) return;
      setBusy("beoordelen");
      const updated = await evaluatePlayerPly(g, ply);
      if (gameRef.current !== g) return;
      g.plies[ply.ply] = updated;
      const { deviated } = lessonAfterPlayerPly(g, updated);
      const serious = updated.label === "fout" || updated.label === "blunder";
      if (g.mode === "training" && serious) {
        try {
          navigator.vibrate?.(updated.label === "blunder" ? [80, 60, 80] : 60);
        } catch {
          /* niet ondersteund */
        }
      }
      // Oefensituatie: doel "promoveren" gehaald?
      if (g.goal === "promoveren" && updated.san.includes("=")) {
        g.result = g.playerColor === "w" ? "1-0" : "0-1";
        g.endReason = "doel";
        finalize(g);
      }
      const over = g.status === "afgelopen" || finishIfOver(g);
      setBusy("");
      await commit();
      if (over) return;
      if (g.mode === "training" && (serious || deviated)) {
        setWaitForContinue(true); // pauze: terugnemen, doorgaan of eerst de coach vragen
        return;
      }
      await runOpponent();
    },
    [commit, runOpponent],
  );

  async function start(color: "w" | "b", elo: number, mode: GameMode, hints = false, opponent: Opponent = "stockfish") {
    if (ongoing) {
      // Een openstaande partij wordt afgesloten als je een nieuwe begint.
      await repo.saveGame({ ...ongoing, status: "afgelopen", result: "*", endReason: "afgebroken" });
    }
    const g = newGame(color, elo, mode, { hints, opponent });
    gameRef.current = g;
    setSelected(null);
    setMoveFrom(null);
    setWaitForContinue(false);
    await commit();
    if (color === "b") await runOpponent();
  }

  async function resume() {
    if (ongoing) await resumeGame(ongoing);
  }

  async function resumeGame(saved: GameRecord) {
    const g: GameRecord = { ...saved, plies: [...saved.plies] };
    gameRef.current = g;
    setOngoing(null);
    setSelected(null);
    await commit();
    const last = g.plies.at(-1);
    if (last && last.color === g.playerColor && !last.label && !last.book) await afterPlayerMove(last);
    else await runOpponent();
    if (g.mode === "training" && g.lesson && g.lesson.stepStatus?.at !== g.plies.length) {
      await lessonStepStatus(g);
      await commit();
    }
  }

  // Vanuit Oefenen: /?hervat=<id> opent die partij direct.
  const onOngoingLoaded = useEffectEvent((g: GameRecord | undefined) => {
    const wanted = new URLSearchParams(window.location.search).get("hervat");
    if (g && wanted === g.id) {
      window.history.replaceState(null, "", "/");
      void resumeGame(g);
    } else setOngoing(g ?? null);
  });
  useEffect(() => {
    repo.getOngoingGame().then(onOngoingLoaded);
  }, [repo]);

  function canMove(): boolean {
    const g = gameRef.current;
    if (!g || busy || waitForContinue || g.status !== "bezig" || selected !== null) return false;
    return chessFromPlies(g.plies, g.startFen).turn() === g.playerColor;
  }

  function onDrop(from: string, to: string | null): boolean {
    const g = gameRef.current;
    setMoveFrom(null);
    if (!g || !to || !canMove()) return false;
    const chess = chessFromPlies(g.plies, g.startFen);
    const piece = chess.get(from as never);
    const promotion = piece?.type === "p" && (to[1] === "8" || to[1] === "1") ? "q" : undefined;
    const ply = applyMove(g, { from, to, promotion });
    if (!ply) return false;
    setGame({ ...g, plies: [...g.plies] });
    void afterPlayerMove(ply);
    return true;
  }

  /** Tik op een eigen stuk om het te kiezen, tik daarna op een doelveld. */
  function onSquareTap(square: string) {
    const g = gameRef.current;
    if (!g || !canMove()) return;
    const chess = chessFromPlies(g.plies, g.startFen);
    if (moveFrom) {
      const legal = chess.moves({ square: moveFrom as never, verbose: true }).some((m) => m.to === square);
      if (legal) {
        onDrop(moveFrom, square);
        return;
      }
    }
    const piece = chess.get(square as never);
    setMoveFrom(piece && piece.color === g.playerColor && square !== moveFrom ? square : null);
  }

  /** Selecteer een zet en zorg dat het bord in beeld is. */
  function selectPly(i: number | null) {
    setSelected(i);
    setMoveFrom(null);
    const el = boardRef.current;
    if (i !== null && el) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function takeBack() {
    const g = gameRef.current;
    if (!g || busy) return;
    while (g.plies.length) {
      const p = g.plies.pop()!;
      if (p.color === g.playerColor) break;
    }
    g.pgn = chessFromPlies(g.plies, g.startFen).pgn();
    lessonReplay(g);
    g.status = "bezig";
    g.result = "*";
    setWaitForContinue(false);
    setSelected(null);
    setMoveFrom(null);
    await commit();
  }

  async function skipStep() {
    const g = gameRef.current;
    if (!g || busy) return;
    lessonSkipStep(g);
    await commit();
    if (g.mode === "training") {
      setBusy("beoordelen");
      await lessonStepStatus(g);
      setBusy("");
      await commit();
    }
  }

  async function continueGame() {
    setWaitForContinue(false);
    await runOpponent();
  }

  async function resign() {
    const g = gameRef.current;
    if (!g || g.status !== "bezig") return;
    if (!confirm("Weet je zeker dat je wilt opgeven?")) return;
    g.result = g.playerColor === "w" ? "0-1" : "1-0";
    g.endReason = "opgegeven";
    finalize(g);
    setWaitForContinue(false);
    setSelected(null);
    setMoveFrom(null);
    await commit();
  }

  /** Volgende hint-stap. De eerste keer rekent Stockfish de beste zet uit (meestal al in de cache). */
  async function nextHint() {
    const g = gameRef.current;
    if (!g) return;
    const at = g.plies.length;
    const current = hint.at === at ? hint : { at, level: 0, hints: null, loading: false };
    if (current.level >= 3 || current.loading) return;
    if (current.hints) {
      setHint({ ...current, level: current.level + 1 });
      return;
    }
    setHint({ ...current, loading: true });
    const fen = chessFromPlies(g.plies, g.startFen).fen();
    const a = await analyse(fen, 3);
    if (gameRef.current !== g || g.plies.length !== at || !a.bestMove) {
      setHint({ at: -1, level: 0, hints: null, loading: false });
      return;
    }
    const san = uciLineToSan(fen, [a.bestMove], 1)[0];
    setHint({ at, level: 1, hints: buildHints(fen, san, a.lines[0]?.score), loading: false });
    g.hintsUsed = (g.hintsUsed ?? 0) + 1;
    await commit();
  }

  /** Eén zet terug of vooruit. Vooruit naar de laatste zet tijdens een lopende partij = terug naar live. */
  function step(d: number) {
    if (!game || !game.plies.length) return;
    const last = game.plies.length - 1;
    const next = Math.max(0, Math.min(last, (selected ?? last) + d));
    selectPly(game.status !== "afgelopen" && d > 0 && next === last && selected !== null ? null : next);
  }

  useKeyShortcuts((key) => {
    if (!game) return false;
    if (key === "ArrowLeft") {
      step(-1);
      return true;
    }
    if (key === "ArrowRight") {
      step(1);
      return true;
    }
    if (key === "Escape" && selected !== null && game.status !== "afgelopen") {
      selectPly(null);
      return true;
    }
    return false;
  });

  if (!game) return <Setup onStart={start} ongoing={ongoing} onResume={resume} />;

  const finished = game.status === "afgelopen";
  const lesson = lessonOf(game);
  const reviewing = selected !== null;
  const showLabels = game.mode === "training" || finished;
  const lastPlayerPly = [...game.plies].reverse().find((p) => p.color === game.playerColor) ?? null;
  const focusPly = selected !== null ? game.plies[selected] : null;
  const playerToMove = !finished && chessFromPlies(game.plies, game.startFen).turn() === game.playerColor;
  const canInteract = playerToMove && !busy && !waitForContinue && !reviewing;
  const selection = canInteract ? moveFrom : null; // geen achtergebleven selectie buiten je beurt

  // Bord: live stelling, of bij een geselecteerde fout de stelling vóór de zet met pijlen.
  const focusIsMistake = !!focusPly?.label && !["beste", "goed"].includes(focusPly.label) && !!focusPly.bestUci;
  const showMistakeArrows = focusIsMistake;
  const arrows: Arrow[] = [];
  let boardFen = game.plies.at(-1)?.fenAfter ?? game.startFen ?? START_FEN;
  const squareStyles: Record<string, React.CSSProperties> = {};
  const highlightPly = focusPly ?? game.plies.at(-1);
  if (focusPly) {
    boardFen = showMistakeArrows ? focusPly.fenBefore : focusPly.fenAfter;
    if (showMistakeArrows) {
      const played = uciToMove(focusPly.uci);
      const best = uciToMove(focusPly.bestUci!);
      arrows.push({ startSquare: played.from, endSquare: played.to, color: "rgba(185,28,28,0.85)" });
      arrows.push({ startSquare: best.from, endSquare: best.to, color: "rgba(4,120,87,0.9)" });
    }
  }
  if (highlightPly && !showMistakeArrows) {
    const lm = uciToMove(highlightPly.uci);
    squareStyles[lm.from] = { background: "rgba(255, 214, 0, 0.35)" };
    squareStyles[lm.to] = { background: "rgba(255, 214, 0, 0.45)" };
  }
  const hintActive = canInteract && hint.at === game.plies.length;
  const hintLevel = hintActive ? hint.level : 0;
  if (hintActive) {
    const marks = hintBoard(hint.hints, hintLevel);
    Object.assign(squareStyles, marks.squareStyles);
    arrows.push(...marks.arrows);
  }
  // Aanval: doelveld van de huidige planstap, en met hulp de pijl van de zet die de stap zet.
  const lessonStep = lesson?.steps && game.lesson!.step !== undefined ? lesson.steps[game.lesson!.step] : undefined;
  if (canInteract && lessonStep) {
    for (const sq of lessonStep.target) squareStyles[sq] = { boxShadow: "inset 0 0 0 4px rgba(217, 119, 6, 0.85)" };
    const st = game.lesson!.stepStatus;
    if (game.mode === "training" && st?.at === game.plies.length && st.from && st.to)
      arrows.push({
        startSquare: st.from,
        endSquare: st.to,
        color:
          st.state === "kan"
            ? "rgba(4, 120, 87, 0.85)"
            : st.state === "nog-niet"
              ? "rgba(185, 28, 28, 0.7)"
              : "rgba(217, 119, 6, 0.85)",
      });
  }
  arrows.push(...draw.arrows);
  Object.assign(squareStyles, draw.squareStyles);
  if (selection) {
    squareStyles[selection] = { background: "rgba(47, 111, 79, 0.5)" };
    for (const m of chessFromPlies(game.plies, game.startFen).moves({ square: selection as never, verbose: true })) {
      squareStyles[m.to] = m.captured
        ? { background: "radial-gradient(circle, transparent 58%, rgba(0,0,0,0.25) 60%)" }
        : { background: "radial-gradient(circle, rgba(0,0,0,0.22) 22%, transparent 24%)" };
    }
  }

  // Doel van een oefensituatie, kort achter de status.
  const lessonOwn =
    game.lesson?.bookEnd !== undefined
      ? game.plies.filter((p) => p.ply >= game.lesson!.bookEnd! && p.color === game.playerColor).length
      : 0;
  const goalText = lesson
    ? game.lesson!.bookEnd === undefined
      ? " · theorie"
      : lesson.steps
        ? game.lesson!.step !== undefined
          ? ` · stap ${game.lesson!.step + 1} van ${lesson.steps.length}`
          : " · val aan"
        : ` · nog ${Math.max(0, LESSON_MOVES - lessonOwn)} zetten`
    : game.goal === "plan"
      ? ` · nog ${Math.max(0, PLAN_MOVES - survivedMoves(game))} zetten`
      : game.goal === "remise"
        ? ` · houd nog ${Math.max(0, SURVIVE_MOVES - survivedMoves(game))} zetten vol`
        : game.goal === "mat"
          ? " · zet mat"
          : game.goal === "promoveren"
            ? " · promoveer"
            : "";

  // Status onder het bord: kort, altijd duidelijk wie aan zet is.
  const status = finished
    ? { text: resultText(game), spin: false }
    : reviewing
      ? { text: plyName(focusPly!), spin: false }
      : busy === "beoordelen"
        ? { text: "Stockfish rekent…", spin: true }
        : busy === "computer"
          ? { text: "Computer denkt…", spin: true }
          : waitForContinue
            ? { text: "Pauze", spin: false }
            : playerToMove
              ? { text: `Jij aan zet${goalText}`, spin: false }
              : { text: "Computer aan zet", spin: false };

  const pauseActions = waitForContinue ? (
    <>
      <Button onClick={takeBack}>
        <Undo2 className="size-4" aria-hidden /> Terugnemen
      </Button>
      <Button variant="primary" onClick={continueGame}>
        Doorgaan
      </Button>
    </>
  ) : undefined;

  // Beoordeling: geselecteerde zet van jou, anders je laatste zet.
  const feedbackPly = focusPly
    ? focusPly.color === game.playerColor
      ? focusPly
      : null
    : finished
      ? null
      : lastPlayerPly;
  const prevEval = feedbackPly ? game.plies[feedbackPly.ply - 1]?.evalAfter : undefined;
  const feedback = (
    <MoveFeedback ply={feedbackPly} previousEval={prevEval} actions={reviewing ? undefined : pauseActions} />
  );

  const chatAllowed = game.mode === "training" || finished;
  const chatPly = focusPly ?? (lastPlayerPly?.label ? lastPlayerPly : null);
  const isBad = !!chatPly?.label && !["beste", "goed"].includes(chatPly.label);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-8">
      <div className="space-y-4">
        {finished && (
          <Summary
            game={game}
            selected={selected}
            onSelect={selectPly}
            onNew={() => {
              gameRef.current = null;
              setGame(null);
              setOngoing(null);
              setSelected(null);
            }}
          />
        )}

        <div ref={boardRef} className="scroll-mt-2 space-y-2">
          {lesson && !finished && <CoachStrip game={game} focus={focusPly} live={canInteract} onSkip={skipStep} />}
          <div
            className={`board-touch mx-auto aspect-square w-full overflow-hidden rounded-lg ${
              // Les: bord niet hoger dan het scherm toelaat, zodat coach, bord en knoppen samen in beeld passen.
              lesson ? "max-w-[min(560px,calc(100svh-18rem))]" : "max-w-[560px]"
            }`}
          >
            <Chessboard
              options={{
                id: "speelbord",
                position: boardFen,
                boardOrientation: game.playerColor === "w" ? "white" : "black",
                onPieceDrop: ({ sourceSquare, targetSquare }) => onDrop(sourceSquare, targetSquare),
                onPieceDrag: () => setMoveFrom(null),
                onSquareClick: ({ square }) => {
                  if (!draw.tap(square)) onSquareTap(square);
                },
                allowDragging: canInteract && !draw.on,
                squareStyles,
                arrows,
                allowDrawingArrows: true, // computer: rechtermuisknop slepen
                ...BOARD_STYLE,
              }}
            />
          </div>
          <EvalBar score={evalAt(game.plies, game.playerColor, selected)} playerColor={game.playerColor} />
          <div className="flex flex-wrap items-center gap-1">
            <IconButton
              label="Vorige zet"
              shortcut={KEYS.prev}
              variant="ghost"
              onClick={() => step(-1)}
              disabled={!game.plies.length || selected === 0}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </IconButton>
            <IconButton
              label="Volgende zet"
              shortcut={KEYS.next}
              variant="ghost"
              onClick={() => step(1)}
              disabled={selected === null || selected === game.plies.length - 1}
            >
              <ChevronRight className="size-5" aria-hidden />
            </IconButton>
            <p className="flex min-w-24 flex-1 items-center gap-2 pl-1 text-sm" role="status" aria-live="polite">
              {status.spin && <LoaderCircle className="size-4 shrink-0 animate-spin text-[var(--muted)]" aria-hidden />}
              <span className="truncate">{draw.on ? "Tik twee velden voor een pijl" : status.text}</span>
            </p>
            {reviewing && !finished && (
              <Button
                variant="primary"
                onClick={() => selectPly(null)}
                title="Terug naar de partij (Esc)"
                aria-keyshortcuts="Escape"
              >
                Live
              </Button>
            )}
            <div className="ml-auto flex items-center gap-1">
              <DrawButton on={draw.on} onClick={draw.toggle} />
              {!finished && !reviewing && (
                <>
                  {(game.mode === "training" || game.hints) && (
                    <HintButton
                      level={hintLevel}
                      onClick={nextHint}
                      disabled={!canInteract}
                      busy={hint.loading && hint.at === game.plies.length}
                    />
                  )}
                  {game.mode === "training" && !waitForContinue && (
                    <IconButton
                      label="Zet terugnemen"
                      variant="ghost"
                      onClick={takeBack}
                      disabled={!!busy || !lastPlayerPly}
                    >
                      <Undo2 className="size-5" aria-hidden />
                    </IconButton>
                  )}
                  <IconButton label="Opgeven" variant="ghost" onClick={resign} className="text-[var(--muted)]">
                    <Flag className="size-5" aria-hidden />
                  </IconButton>
                </>
              )}
            </div>
          </div>
        </div>

        {hintActive && <HintText hints={hint.hints} level={hintLevel} />}

        {lesson && <PlanList game={game} />}

        {/* Telefoon: beoordeling direct onder het bord, met de pauzeknoppen erin. */}
        {showLabels && feedbackPly?.label && <div className="lg:hidden">{feedback}</div>}
      </div>

      <div className="space-y-4">
        {showLabels && feedbackPly?.label && <div className="hidden lg:block">{feedback}</div>}
        <div className="border-y border-[var(--border)] py-1">
          <MoveList plies={game.plies} selected={selected} onSelect={selectPly} showLabels={showLabels} />
        </div>
        {chatAllowed && (
          <CoachChat
            key={`${game.id}-${chatPly?.ply ?? "live"}`}
            placeholder={chatPly ? `Vraag iets over ${plyName(chatPly)}` : "Vraag de coach"}
            buildFacts={(question) =>
              buildFacts({
                plies: game.plies,
                startFen: game.startFen,
                playerColor: game.playerColor,
                focusPly: chatPly?.ply ?? null,
                question,
              })
            }
            suggestions={
              chatPly
                ? isBad
                  ? ["Waarom fout?", "Wat was beter?"]
                  : ["Waarom goed?", "Wat nu?"]
                : ["Wat is het plan?"]
            }
          />
        )}
      </div>
    </div>
  );
}
