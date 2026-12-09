"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, LoaderCircle } from "lucide-react";
import type { GameMode } from "@/lib/db/types";
import { startGameFrom } from "@/lib/client/start-game";
import { LESSON_MOVES, lessonFor } from "@/lib/training/lessons";
import { OPENINGS, openingName, type Side } from "@/lib/training/drills";
import { theoryFor } from "@/lib/training/theory";
import { EloPicker, useStoredElo } from "./EloPicker";
import { OpponentPicker, useOpponentPreparation, useStoredOpponent } from "./OpponentPicker";
import { Button, IconButton, KEYS, Segmented, useKeyShortcuts } from "./ui";

const SIDE_KEY = "schaakcoach.oefenkant";

/** Startscherm van een les-partij: wat je gaat doen, de kant (bij openingen), sterkte en hulp kiezen. */
export function LessonIntro({ id }: { id: string }) {
  const lesson = lessonFor(id)!;
  const router = useRouter();
  const drill = lesson.kind === "opening" ? OPENINGS.find((o) => o.id === lesson.opening) : undefined;
  // Kant: uit de link (?kant=zwart), anders de laatst gekozen kant bij Oefenen (op de server: de kant van de les).
  const initialSide = useSyncExternalStore<Side>(
    () => () => {},
    () => {
      const kant = new URLSearchParams(window.location.search).get("kant");
      if (kant === "wit" || kant === "zwart") return kant === "wit" ? "w" : "b";
      try {
        const v = localStorage.getItem(SIDE_KEY);
        if (v === "w" || v === "b") return v;
      } catch {
        /* negeren */
      }
      return lesson.side;
    },
    () => lesson.side,
  );
  const [chosenSide, setChosenSide] = useState<Side | null>(null);
  const side = drill ? (chosenSide ?? initialSide) : lesson.side;
  const title = drill ? openingName(drill, side) : lesson.title;
  const [elo, setElo] = useStoredElo();
  const [opponent, setOpponent] = useStoredOpponent();
  const prep = useOpponentPreparation();
  const [mode, setMode] = useState<GameMode>("training");
  const [starting, setStarting] = useState(false);
  const theory = theoryFor({ lesson: lesson.id }) ?? theoryFor({ opening: lesson.opening });
  const back = () => (window.history.length > 1 ? router.back() : router.push("/oefenen"));
  useKeyShortcuts((key) => (key === "Escape" ? (back(), true) : false));

  async function start() {
    if (!(await prep.prepare(opponent))) return;
    setStarting(true);
    await startGameFrom(
      router,
      side,
      elo,
      { source: `les:${lesson.id}`, lesson: lesson.id, opening: title, opponent },
      mode,
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="flex items-center gap-1">
        <IconButton label="Terug" shortcut={KEYS.back} variant="ghost" onClick={back}>
          <ArrowLeft className="size-5" aria-hidden />
        </IconButton>
        <div className="min-w-0">
          <p className="text-sm text-[var(--muted)]">
            {lesson.steps ? "Aanval" : drill ? "Opening leren" : "Les-partij"} · met {side === "w" ? "wit" : "zwart"}
          </p>
          <h1 className="truncate text-2xl font-bold tracking-tight">{title}</h1>
        </div>
      </div>

      <p className="text-pretty text-[15px] leading-relaxed">{lesson.intro}</p>

      {lesson.steps ? (
        <section aria-label="Plan" className="space-y-2">
          <h2 className="text-sm text-[var(--muted)]">Het plan</h2>
          <ol className="space-y-3">
            {lesson.steps.map((st, i) => (
              <li key={st.id} className="flex gap-3">
                <span className="num w-5 shrink-0 font-semibold text-[var(--muted)]">{i + 1}</span>
                <span>
                  <span className="block font-medium">{st.text}</span>
                  <span className="block text-pretty text-sm text-[var(--muted)]">{st.why}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-[var(--muted)]">
            Vóór elke zet zie je welke stap aan de beurt is. Met Begeleid rekent de coach vooraf na of die stap nu kan.
            Geslaagd als je alle stappen zet en daarna niet slechter staat.
          </p>
        </section>
      ) : lesson.missions.length ? (
        <section aria-label="Missies" className="space-y-2">
          <h2 className="text-sm text-[var(--muted)]">Missies</h2>
          <ul className="space-y-3">
            {lesson.missions.map((m) => (
              <li key={m.id}>
                <p className="font-medium">{m.text}</p>
                <p className="text-pretty text-sm text-[var(--muted)]">{m.why}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-[var(--muted)]">
            Na de theorie speel je nog {LESSON_MOVES} zetten. Geslaagd als je alle missies haalt en dan niet duidelijk
            slechter staat.
          </p>
        </section>
      ) : (
        <p className="text-sm text-[var(--muted)]">
          Na de theorie speel je nog {LESSON_MOVES} zetten met het plan. Geslaagd als je dan niet duidelijk slechter
          staat.
        </p>
      )}

      {drill && (
        <Segmented
          label="Kant"
          value={side}
          onChange={(s) => {
            setChosenSide(s);
            try {
              localStorage.setItem(SIDE_KEY, s);
            } catch {
              /* negeren */
            }
          }}
          options={[
            { value: "w", label: "Met wit" },
            { value: "b", label: "Met zwart" },
          ]}
        />
      )}

      <OpponentPicker value={opponent} onChange={setOpponent} />

      <EloPicker elo={elo} onChange={setElo} />

      <div className="space-y-2">
        <Segmented
          label="Hulp"
          value={mode}
          onChange={setMode}
          options={[
            { value: "training", label: "Begeleid" },
            { value: "partij", label: "Zelfstandig" },
          ]}
        />
        <p className="text-sm text-[var(--muted)]">
          {mode === "training"
            ? "Hints, terugnemen, de coach rekent vooraf mee en pauzeert als je de theorie verlaat of een fout maakt."
            : "Alleen het commentaar van de coach; geen hints en geen terugnemen."}
        </p>
      </div>

      <Button variant="primary" block className="min-h-14 text-base" onClick={start} disabled={starting || prep.busy}>
        {(starting || prep.busy) && <LoaderCircle className="size-4 animate-spin" aria-hidden />} Start de les
      </Button>
      {prep.status}

      {theory && (
        <Link
          href={`/oefenen/theorie/${theory}`}
          className="flex min-h-12 items-center justify-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--fg)]"
        >
          <BookOpen className="size-4" aria-hidden />{" "}
          {lesson.steps ? "Bekijk het plan op het bord" : "Eerst de theorie lezen"}
        </Link>
      )}
    </div>
  );
}
