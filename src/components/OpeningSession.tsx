"use client";

import { useRouter } from "next/navigation";
import { OPENINGS, type Side } from "@/lib/training/drills";
import { OpeningDrillView } from "./TrainingView";

/** Openingsoefening als eigen pagina (vanaf een theoriepagina via "Oefen met …"). */
export function OpeningSession({ id, side }: { id: string; side: Side }) {
  const router = useRouter();
  const drill = OPENINGS.find((o) => o.id === id)!;
  return (
    <OpeningDrillView
      drill={drill}
      side={side}
      onExit={() => (window.history.length > 1 ? router.back() : router.push("/oefenen"))}
    />
  );
}
