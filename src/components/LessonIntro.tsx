"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, LoaderCircle } from "lucide-react";
import type { GameMode } from "@/lib/db/types";
import { startGameFrom } from "@/lib/client/start-game";
import { LESSON_MOVES, lessonFor } from "@/lib/training/lessons";
import { theoryFor } from "@/lib/training/theory";
import { EloPicker, useStoredElo } from "./EloPicker";
import { Button, IconButton, KEYS, Segmented, useKeyShortcuts } from "./ui";

/** Startscherm van een les-partij: wat je gaat doen, de missies, sterkte en hulp kiezen. */
export function LessonIntro({ id }: { id: string }) {
  const lesson = lessonFor(id)!;
  const router = useRouter();
  const [elo, setElo] = useStoredElo();
  const [mode, setMode] = useState<GameMode>("training");
  const [starting, setStarting] = useState(false);
  const theory = theoryFor({ opening: lesson.opening });
  const back = () => (window.history.length > 1 ? router.back() : router.push("/oefenen"));
  useKeyShortcuts((key) => (key === "Escape" ? (back(), true) : false));

  async function start() {
    setStarting(true);
    await startGameFrom(
      router,
      lesson.side,
      elo,
      { source: `les:${lesson.id}`, lesson: lesson.id, opening: lesson.title },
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
          <p className="text-sm text-[var(--muted)]">Les-partij · met {lesson.side === "w" ? "wit" : "zwart"}</p>
          <h1 className="truncate text-2xl font-bold tracking-tight">{lesson.title}</h1>
        </div>
      </div>

      <p className="text-pretty text-[15px] leading-relaxed">{lesson.intro}</p>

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
            ? "Hints, terugnemen, en de coach pauzeert als je de theorie verlaat of een fout maakt."
            : "Alleen het commentaar van de coach; geen hints en geen terugnemen."}
        </p>
      </div>

      <Button variant="primary" block className="min-h-14 text-base" onClick={start} disabled={starting}>
        {starting && <LoaderCircle className="size-4 animate-spin" aria-hidden />} Start de les
      </Button>

      {theory && (
        <Link
          href={`/oefenen/theorie/${theory}`}
          className="flex min-h-12 items-center justify-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--fg)]"
        >
          <BookOpen className="size-4" aria-hidden /> Eerst de theorie lezen
        </Link>
      )}
    </div>
  );
}
