"use client";

import { useState, useSyncExternalStore } from "react";
import type { Opponent } from "@/lib/db/types";
import { loadMaia, maiaDownloaded, type MaiaProgress } from "@/lib/chess/maia";
import { Segmented } from "./ui";

const KEY = "schaakcoach.tegenstander";

/** Laatst gekozen tegenstander (localStorage; op de server Stockfish, zodat er geen hydration-verschil is). */
export function useStoredOpponent(): [Opponent, (o: Opponent) => void] {
  const stored = useSyncExternalStore<Opponent>(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(KEY) === "maia" ? "maia" : "stockfish";
      } catch {
        return "stockfish";
      }
    },
    () => "stockfish",
  );
  const [chosen, setChosen] = useState<Opponent | null>(null);
  const set = (o: Opponent) => {
    setChosen(o);
    try {
      localStorage.setItem(KEY, o);
    } catch {
      /* negeren */
    }
  };
  return [chosen ?? stored, set];
}

/** Keuze Stockfish of Maia, met een korte uitleg van wat het verschil is. */
export function OpponentPicker({ value, onChange }: { value: Opponent; onChange: (o: Opponent) => void }) {
  return (
    <div className="space-y-2">
      <Segmented
        label="Tegenstander"
        value={value}
        onChange={onChange}
        options={[
          { value: "stockfish", label: "Stockfish" },
          { value: "maia", label: "Mens (Maia)" },
        ]}
      />
      <p className="text-pretty text-sm text-[var(--muted)]">
        {value === "stockfish"
          ? "Een schaakcomputer met beperkte sterkte."
          : "Speelt als een mens van deze rating, met menselijke fouten (Maia-2). In de opening speelt hij theorie, vanaf zet 11 als mens. Niveaus van onder 1100 tot 2000+. De eerste keer ±57 MB downloaden."}
      </p>
    </div>
  );
}

/**
 * Maia klaarzetten vóór de partij begint (de eerste keer: download). Geeft een functie die je await't, plus de
 * voortgang en een eventuele fout om te tonen.
 */
export function useOpponentPreparation() {
  const [progress, setProgress] = useState<MaiaProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function prepare(opponent: Opponent): Promise<boolean> {
    if (opponent !== "maia") return true;
    setError(null);
    try {
      // Alleen voortgang tonen als er echt gedownload wordt; uit de cache is Maia meteen klaar.
      if (await maiaDownloaded()) await loadMaia();
      else {
        setProgress({ loaded: 0, total: 1 });
        await loadMaia(setProgress);
      }
      return true;
    } catch {
      setError("Maia kon niet geladen worden. Controleer je verbinding en probeer opnieuw.");
      return false;
    } finally {
      setProgress(null);
    }
  }
  const status = progress ? (
    <p className="num text-center text-sm text-[var(--muted)]" role="status">
      Maia downloaden… {Math.round(progress.loaded / 1e6)} van {Math.round(progress.total / 1e6)} MB
    </p>
  ) : error ? (
    <p className="text-center text-sm text-[var(--danger)]" role="alert">
      {error}
    </p>
  ) : null;
  return { prepare, busy: !!progress, status };
}
