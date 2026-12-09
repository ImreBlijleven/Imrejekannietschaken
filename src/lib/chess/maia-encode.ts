// Invoer en uitvoer van Maia-2 (MIT, github.com/CSSLab/maia2), zonder runtime: werkt in browser en Node.
// Dit is een vertaling van `board_to_tensor`, `map_to_category` en de spiegeling uit maia2/utils.py en
// maia2/inference.py. Maia ziet de stelling altijd vanuit de partij die aan zet is: staat zwart aan zet, dan
// wordt het bord gespiegeld (rijen omgedraaid, kleuren gewisseld) en ook de zetten.

import { Chess } from "chess.js";

/** Maia-2 kent 11 niveaus: onder 1100, 1100–1199 … 1900–1999, en 2000 of hoger. */
export function maiaEloBucket(elo: number): number {
  if (elo < 1100) return 0;
  if (elo >= 2000) return 10;
  return 1 + Math.floor((elo - 1100) / 100);
}

const PIECES = ["p", "n", "b", "r", "q", "k"] as const;

/** rij (0 = eerste rij) en lijn (0 = a) van een veld als "e4" */
const rc = (sq: string) => [Number(sq[1]) - 1, sq.charCodeAt(0) - 97] as const;
/** Veld spiegelen: e2 ↔ e7 */
export const mirrorSquare = (sq: string) => `${sq[0]}${9 - Number(sq[1])}`;
/** Zet spiegelen: e7e5 ↔ e2e4 (promotiestuk blijft) */
export const mirrorUci = (uci: string) => mirrorSquare(uci.slice(0, 2)) + mirrorSquare(uci.slice(2, 4)) + uci.slice(4);

/**
 * Het bord als tensor [18, 8, 8] (plat): 12 vlakken stukken (wit p n b r q k, zwart p n b r q k), 1 vlak "wit aan
 * zet", 4 vlakken rokaderechten (wit kort, wit lang, zwart kort, zwart lang) en 1 vlak met het en-passantveld.
 * Altijd vanuit de partij aan zet; `mirrored` zegt of het bord daarvoor gespiegeld is.
 */
export function encodeBoard(fen: string): { tensor: Float32Array; mirrored: boolean } {
  const chess = new Chess(fen);
  const mirrored = chess.turn() === "b";
  const t = new Float32Array(18 * 64);
  const set = (ch: number, sq: string) => {
    const [r, c] = rc(mirrored ? mirrorSquare(sq) : sq);
    t[ch * 64 + r * 8 + c] = 1;
  };
  for (const p of chess.board().flat()) {
    if (!p) continue;
    // Na spiegelen zijn de kleuren gewisseld: de partij aan zet is altijd "wit".
    const white = (p.color === "w") !== mirrored;
    set(PIECES.indexOf(p.type) + (white ? 0 : 6), p.square);
  }
  // Na eventueel spiegelen is altijd wit aan zet.
  for (let i = 0; i < 64; i++) t[12 * 64 + i] = 1;
  const castling = fen.split(" ")[2];
  // Rechten van de partij aan zet tellen als "wit".
  const [ownK, ownQ, oppK, oppQ] = mirrored ? ["k", "q", "K", "Q"] : ["K", "Q", "k", "q"];
  [ownK, ownQ, oppK, oppQ].forEach((flag, i) => {
    if (castling.includes(flag)) for (let j = 0; j < 64; j++) t[(13 + i) * 64 + j] = 1;
  });
  const ep = fen.split(" ")[3];
  if (ep && ep !== "-" && epCapturable(chess, ep)) set(17, ep);
  return { tensor: t, mirrored };
}

/**
 * python-chess zet `ep_square` alleen als er echt en passant geslagen kan worden; FEN's van chess.js noemen
 * het veld ook zonder slagmogelijkheid. Daarom controleren we dat hier, zodat de invoer gelijk is aan Maia's training.
 */
function epCapturable(chess: Chess, ep: string): boolean {
  return chess.moves({ verbose: true }).some((m) => m.to === ep && m.piece === "p" && m.flags.includes("e"));
}

/** Legale zetten met hun index in Maia's zettenlijst (in Maia's gespiegelde blik als zwart aan zet is). */
export function legalMoveIndices(fen: string, moveIndex: Map<string, number>): { uci: string; index: number }[] {
  const chess = new Chess(fen);
  const mirrored = chess.turn() === "b";
  const out: { uci: string; index: number }[] = [];
  for (const m of chess.moves({ verbose: true })) {
    const uci = m.from + m.to + (m.promotion ?? "");
    const index = moveIndex.get(mirrored ? mirrorUci(uci) : uci);
    if (index !== undefined) out.push({ uci, index });
  }
  return out;
}

/** Kansen per legale zet uit de logits (softmax alleen over de legale zetten). */
export function moveProbabilities(
  logits: ArrayLike<number>,
  legal: { uci: string; index: number }[],
): { uci: string; p: number }[] {
  const vals = legal.map((m) => Number(logits[m.index]));
  const max = Math.max(...vals);
  const exps = vals.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return legal.map((m, i) => ({ uci: m.uci, p: exps[i] / sum })).sort((a, b) => b.p - a.p);
}

/**
 * Kies een zet zoals een mens: willekeurig naar kans, maar alleen uit zetten met minstens 5% kans (zo speelt Maia
 * niet af en toe een zet die vrijwel geen mens op dit niveau zou doen). Geeft ook de onzekerheid (0..1) terug,
 * voor een menselijke bedenktijd.
 */
export function pickHumanMove(probs: { uci: string; p: number }[], random = Math.random) {
  const pool = probs.filter((m) => m.p >= 0.05);
  const options = pool.length ? pool : probs.slice(0, 1);
  const total = options.reduce((a, m) => a + m.p, 0);
  let r = random() * total;
  let choice = options[options.length - 1];
  for (const m of options)
    if ((r -= m.p) < 0) {
      choice = m;
      break;
    }
  const entropy = -probs.reduce((a, m) => a + (m.p > 0 ? m.p * Math.log(m.p) : 0), 0);
  const uncertainty = probs.length > 1 ? Math.min(1, entropy / Math.log(Math.min(probs.length, 10))) : 0;
  return { uci: choice.uci, p: choice.p, uncertainty };
}
