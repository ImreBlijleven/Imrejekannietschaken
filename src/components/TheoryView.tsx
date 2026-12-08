"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LESSONS } from "@/lib/training/lessons";
import { Chess } from "chess.js";
import { Chessboard, type Arrow } from "react-chessboard";
import { ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { describeMove } from "@/lib/coach/describe";
import { ELO_MAX } from "@/lib/client/game-flow";
import { startGameFrom } from "@/lib/client/start-game";
import { OPENINGS, POSITIONS, currentVariation } from "@/lib/training/drills";
import type { TheoryArrow, TheoryMarks, TheoryPage, TheoryStep } from "@/lib/training/theory";
import { BOARD_STYLE, Button, IconButton, KEYS, useKeyShortcuts } from "./ui";

const ARROW_COLOR: Record<NonNullable<TheoryArrow[2]>, string> = {
  plan: "rgba(47, 111, 79, 0.85)",
  dreiging: "rgba(200, 50, 50, 0.8)",
  idee: "rgba(217, 119, 6, 0.9)",
};

/** "Rd1+: toren van c1 naar d1, geeft schaak" → "Toren van c1 naar d1, geeft schaak." */
function whatText(fen: string, san: string): string {
  const d = describeMove(fen, san).replace(/^[^:]+:\s*/, "");
  return `${d.charAt(0).toUpperCase()}${d.slice(1)}.`;
}

/** "1.e4 e5 2.Nf3" vanaf de beginstelling. */
function numbered(moves: string[]): string {
  return moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.${m}` : m)).join(" ");
}

/** Theoriepagina: kern, doel, en een bord waarop je zet voor zet door de techniek bladert. */
export function TheoryView({ page }: { page: TheoryPage }) {
  const router = useRouter();
  const [step, setStep] = useState(0); // 0 = beginstelling, n = na n zetten
  const [starting, setStarting] = useState(false);
  const [variant, setVariant] = useState<number | null>(null); // index in page.variations, null = hoofdlijn
  const drill = page.section === "opening" ? OPENINGS.find((o) => o.id === page.id) : undefined;

  // Zetten die nu op het bord staan: de hoofdlijn of een variant. Bij een variant hergebruiken we de
  // uitleg van de hoofdlijn zolang de zetten gelijk zijn.
  const steps: TheoryStep[] = useMemo(() => {
    const v = variant === null ? null : page.variations?.[variant];
    if (!v) return page.steps;
    let same = true;
    return v.moves.map((san, i) => {
      same = same && page.steps[i]?.san === san;
      return same ? page.steps[i] : { san };
    });
  }, [page, variant]);

  const positions = useMemo(() => {
    const c = new Chess(page.fen);
    const out = [{ fen: c.fen(), label: "" }];
    for (const s of steps) {
      const before = c.fen();
      const moveNo = Number(before.split(" ")[5]);
      const white = before.split(" ")[1] === "w";
      c.move(s.san);
      out.push({ fen: c.fen(), label: `${moveNo}${white ? "." : "…"}` });
    }
    return out;
  }, [page, steps]);

  const last = steps.length;
  const go = (n: number) => setStep(Math.max(0, Math.min(last, n)));
  useKeyShortcuts((key) => {
    if (key === "ArrowLeft") return (go(step - 1), true);
    if (key === "ArrowRight") return (go(step + 1), true);
    if (key === "Escape") return (router.push("/oefenen"), true);
    return false;
  });

  const current = step === 0 ? null : steps[step - 1];
  const variationName =
    drill && step > 0
      ? currentVariation(
          drill,
          steps.slice(0, step).map((x) => x.san),
        )
      : null;
  const marks: TheoryMarks = current ?? page.start;
  const arrows: Arrow[] = (marks.arrows ?? []).map(([from, to, kind = "plan"]) => ({
    startSquare: from,
    endSquare: to,
    color: ARROW_COLOR[kind],
  }));
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (current) {
    const m = new Chess(positions[step - 1].fen).move(current.san);
    squareStyles[m.from] = { background: "rgba(255, 214, 0, 0.35)" };
    squareStyles[m.to] = { background: "rgba(255, 214, 0, 0.45)" };
  }
  for (const sq of marks.squares ?? []) squareStyles[sq] = { boxShadow: "inset 0 0 0 4px rgba(217, 119, 6, 0.85)" };

  async function practice(side = page.side) {
    if ("lesson" in page.practice) {
      router.push(`/oefenen/les/${page.practice.lesson}`);
      return;
    }
    if ("opening" in page.practice) {
      router.push(`/oefenen/les/${page.practice.opening}?kant=${side === "w" ? "wit" : "zwart"}`);
      return;
    }
    if ("theme" in page.practice) {
      router.push(`/oefenen/puzzels/${page.practice.theme}`);
      return;
    }
    const id = page.practice.position;
    const p = POSITIONS.find((x) => x.id === id);
    if (!p) return;
    setStarting(true);
    await startGameFrom(router, p.side, ELO_MAX, { startFen: p.fen, source: `oefenen:${p.id}`, goal: p.goal });
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-8">
      <div className="space-y-3">
        <div className="flex items-center gap-1">
          <IconButton
            label="Terug naar oefeningen"
            shortcut={KEYS.back}
            variant="ghost"
            onClick={() => router.push("/oefenen")}
          >
            <ArrowLeft className="size-5" aria-hidden />
          </IconButton>
          <div className="min-w-0">
            <p className="text-sm text-[var(--muted)]">
              Theorie ·{" "}
              {page.section === "eindspel"
                ? "Eindspel"
                : page.section === "opening"
                  ? "Opening"
                  : page.section === "aanval"
                    ? "Aanval"
                    : "Tactiek"}
            </p>
            <h1 className="truncate text-lg font-semibold">{page.title}</h1>
          </div>
        </div>

        <p className="text-pretty text-[15px] leading-relaxed">{page.core}</p>
        <p className="text-pretty text-[15px] leading-relaxed">
          <span className="font-semibold">Doel: </span>
          {page.goal}
        </p>

        <div className="board-touch aspect-square w-full max-w-[560px] overflow-hidden rounded-lg">
          <Chessboard
            options={{
              id: `theorie-${page.id}`,
              position: positions[step].fen,
              boardOrientation: page.side === "w" ? "white" : "black",
              allowDragging: false,
              arrows,
              squareStyles,
              ...BOARD_STYLE,
            }}
          />
        </div>

        <div className="flex items-center gap-2">
          <IconButton label="Vorige zet" shortcut={KEYS.prev} onClick={() => go(step - 1)} disabled={step === 0}>
            <ChevronLeft className="size-5" aria-hidden />
          </IconButton>
          <p className="num flex-1 text-center text-sm text-[var(--muted)]" aria-live="polite">
            {step === 0 ? "Beginstelling" : `Zet ${step} van ${last}`}
          </p>
          <IconButton
            label="Volgende zet"
            shortcut={KEYS.next}
            variant={step < last ? "primary" : "secondary"}
            onClick={() => go(step + 1)}
            disabled={step === last}
          >
            <ChevronRight className="size-5" aria-hidden />
          </IconButton>
        </div>
      </div>

      <div className="space-y-5">
        <section aria-label="Uitleg bij deze stap" className="min-h-28 space-y-1.5">
          {current ? (
            <>
              {variationName && <p className="text-sm font-medium text-[var(--accent)]">{variationName}</p>}
              <p className="flex items-baseline gap-2">
                <span className="san text-lg font-semibold">
                  {positions[step].label} {current.san}
                </span>
              </p>
              <p className="text-sm text-[var(--muted)]">{whatText(positions[step - 1].fen, current.san)}</p>
              {current.why && <p className="text-pretty text-[15px] leading-relaxed">{current.why}</p>}
            </>
          ) : (
            <p className="text-pretty text-[15px] leading-relaxed">{page.start.text}</p>
          )}
        </section>

        <ol className="flex flex-wrap gap-1.5" aria-label="Zetten">
          {steps.map((s, i) => (
            <li key={i}>
              <button
                onClick={() => go(i + 1)}
                aria-current={step === i + 1 ? "step" : undefined}
                className={`san min-h-11 min-w-11 rounded-md px-2.5 text-sm ${
                  step === i + 1
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--panel)] hover:bg-[var(--border)]"
                }`}
              >
                {positions[i + 1].label.endsWith(".") || i === 0 ? `${positions[i + 1].label} ` : ""}
                {s.san}
              </button>
            </li>
          ))}
        </ol>

        {page.variations && (
          <section aria-label="Varianten" className="space-y-2">
            <h2 className="flex items-baseline justify-between text-sm text-[var(--muted)]">
              Varianten
              {variant !== null && (
                <button
                  onClick={() => {
                    setVariant(null);
                    setStep(0);
                  }}
                  className="min-h-11 px-1 font-medium text-[var(--accent)] underline-offset-2 hover:underline"
                >
                  Terug naar de hoofdlijn
                </button>
              )}
            </h2>
            <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {page.variations.map((v, i) => (
                <li key={v.name}>
                  <button
                    onClick={() => {
                      setVariant(i);
                      setStep(v.moves.length);
                    }}
                    aria-current={variant === i ? "true" : undefined}
                    className={`flex min-h-14 w-full flex-col items-start gap-0.5 px-1 py-2.5 text-left ${
                      variant === i ? "bg-[var(--panel)]" : ""
                    }`}
                  >
                    <span className="font-medium">{v.name}</span>
                    <span className="san text-sm text-[var(--muted)]">{numbered(v.moves)}</span>
                    {v.idea && <span className="text-pretty text-sm">{v.idea}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Onthoud" className="space-y-2">
          <h2 className="text-sm text-[var(--muted)]">Onthoud</h2>
          <ul className="list-disc space-y-1 pl-5 text-[15px] leading-relaxed marker:text-[var(--muted)]">
            {page.remember.map((r) => (
              <li key={r} className="text-pretty">
                {r}
              </li>
            ))}
          </ul>
        </section>

        {page.lichessId && (
          <p className="text-xs text-[var(--muted)]">
            Stelling uit een{" "}
            <a
              href={`https://lichess.org/training/${page.lichessId}`}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2"
            >
              Lichess-puzzel
            </a>
          </p>
        )}

        {LESSONS.filter((l) => l.steps && l.opening === page.id).map((l) => (
          <Link
            key={l.id}
            href={`/oefenen/les/${l.id}`}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--on-accent)] sm:min-h-11"
          >
            {l.steps ? `Oefen de ${l.title.toLowerCase()}` : "Les-partij met coach"}{" "}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ))}
        {drill ? (
          <div className="grid grid-cols-2 gap-2">
            {(page.side === "w" ? (["w", "b"] as const) : (["b", "w"] as const)).map((side, i) => (
              <Button key={side} variant={i === 0 ? "primary" : "secondary"} onClick={() => practice(side)}>
                Oefen met {side === "w" ? "wit" : "zwart"}
              </Button>
            ))}
          </div>
        ) : (
          <Button variant="primary" block onClick={() => practice()} disabled={starting}>
            {starting ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null} Oefen dit
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
