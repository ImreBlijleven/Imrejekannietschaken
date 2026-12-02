"use client";

import { useState, useSyncExternalStore } from "react";
import { Minus, Plus } from "lucide-react";
import { ELO_MAX, ELO_MIN, STOCKFISH_ELO_MIN } from "@/lib/client/game-flow";
import { IconButton } from "./ui";

const ELO_KEY = "schaakcoach.elo";

/** Laatst gekozen Elo (localStorage; op de server de standaardwaarde, zodat er geen hydration-verschil is). */
export function useStoredElo(): [number, (v: number) => void] {
  const stored = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        const v = Number(localStorage.getItem(ELO_KEY));
        return v >= ELO_MIN && v <= ELO_MAX ? v : 1200;
      } catch {
        return 1200;
      }
    },
    () => 1200,
  );
  const [chosen, setChosen] = useState<number | null>(null);
  const set = (v: number) => {
    setChosen(v);
    try {
      localStorage.setItem(ELO_KEY, String(v));
    } catch {
      /* negeren */
    }
  };
  return [chosen ?? stored, set];
}

/** Schuif voor de sterkte van de computer, met knoppen voor stappen van 50. */
export function EloPicker({ elo, onChange }: { elo: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-2">
      <p className="flex items-baseline justify-between">
        <span className="text-sm text-[var(--muted)]">Tegenstander</span>
        <span className="num text-lg font-semibold">
          {elo}
          {elo < STOCKFISH_ELO_MIN && <span className="text-sm font-normal text-[var(--muted)]"> ≈</span>}
        </span>
      </p>
      <div className="flex items-center gap-2">
        <IconButton
          label="50 Elo lager"
          onClick={() => onChange(Math.max(ELO_MIN, elo - 50))}
          disabled={elo <= ELO_MIN}
        >
          <Minus className="size-5" aria-hidden />
        </IconButton>
        <input
          type="range"
          min={ELO_MIN}
          max={ELO_MAX}
          step={50}
          value={elo}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Elo van de computer"
          aria-valuetext={`Elo ${elo}`}
          className="h-12 w-full sm:h-11"
        />
        <IconButton
          label="50 Elo hoger"
          onClick={() => onChange(Math.min(ELO_MAX, elo + 50))}
          disabled={elo >= ELO_MAX}
        >
          <Plus className="size-5" aria-hidden />
        </IconButton>
      </div>
    </div>
  );
}
