"use client";

import { useRouter } from "next/navigation";
import { getRepository } from "@/lib/db/dexie-repository";
import { THEME_NAMES, loadPuzzleRating, loadPuzzles, pickPuzzles } from "@/lib/training/puzzles";
import { PuzzleSession } from "./PuzzleSession";

/** Puzzels in één thema als eigen pagina (bv. vanaf een theoriepagina via "Oefen dit"). */
export function ThemeSession({ theme }: { theme: string }) {
  const router = useRouter();
  return (
    <PuzzleSession
      title={THEME_NAMES[theme]}
      load={async () => {
        const [all, reviews] = await Promise.all([loadPuzzles(), getRepository().listReviews("puzzel")]);
        return pickPuzzles(all, [theme], loadPuzzleRating(), new Map(reviews.map((r) => [r.id, r])));
      }}
      onExit={() => (window.history.length > 1 ? router.back() : router.push("/oefenen"))}
    />
  );
}
