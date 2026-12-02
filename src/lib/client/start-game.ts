"use client";

import type { useRouter } from "next/navigation";
import { getRepository } from "../db/dexie-repository";
import { winPercent } from "../chess/evaluation";
import type { Side } from "../training/drills";
import { analyse } from "./analysis";
import { newGame } from "./game-flow";
import type { GameMode } from "../db/types";

/** Start een partij vanuit een oefening en open die op het speelscherm. */
export async function startGameFrom(
  router: ReturnType<typeof useRouter>,
  side: Side,
  elo: number,
  from: Parameters<typeof newGame>[3],
  mode: GameMode = "training",
) {
  const repo = getRepository();
  const ongoing = await repo.getOngoingGame();
  if (ongoing) await repo.saveGame({ ...ongoing, status: "afgelopen", result: "*", endReason: "afgebroken" });
  const game = newGame(side, elo, mode, from);
  const last = game.plies.at(-1);
  if (last) {
    // Evaluatie van de eindstelling van de theorie, voor de winstkansbalk.
    last.evalAfter = (await analyse(last.fenAfter, 1)).lines[0]?.score ?? { cp: 0 };
    last.bookEval = true;
    // Middenspel-plan: winstkans bij de start onthouden als maatstaf.
    if (from?.goal === "plan") game.goalBaseline = winPercent(last.evalAfter, side);
  }
  await repo.saveGame(game);
  router.push(`/?hervat=${game.id}`);
}
