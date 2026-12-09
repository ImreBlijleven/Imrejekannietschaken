// Openingsboek van de hele app: alle theorielijnen van de openingsoefeningen, per stelling (dus ook na een
// andere zettenvolgorde). Gebruikt door de menselijke tegenstander (Maia) in de opening: Maia-2 is getraind
// zonder de eerste 10 zetten van elke partij (maia2-training.yaml: first_n_moves: 10) en kent de opening niet.

import { Chess } from "chess.js";
import { OPENINGS } from "./drills";

const key = (fen: string) => fen.split(" ").slice(0, 4).join(" ");
let index: Map<string, Map<string, number>> | null = null;

function bookIndex(): Map<string, Map<string, number>> {
  if (index) return index;
  index = new Map();
  for (const o of OPENINGS)
    for (const line of o.lines) {
      const c = new Chess();
      for (const san of line) {
        const k = key(c.fen());
        const next = index.get(k) ?? new Map<string, number>();
        const lan = c.move(san).lan;
        next.set(lan, (next.get(lan) ?? 0) + 1);
        index.set(k, next);
      }
    }
  return index;
}

/** Een theoriezet in deze stelling (UCI), gekozen naar hoe vaak hij in de lijnen voorkomt; anders null. */
export function bookMoveAt(fen: string, random = Math.random): string | null {
  const next = bookIndex().get(key(fen));
  if (!next?.size) return null;
  const total = [...next.values()].reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (const [uci, n] of next) if ((r -= n) < 0) return uci;
  return [...next.keys()].at(-1) ?? null;
}
