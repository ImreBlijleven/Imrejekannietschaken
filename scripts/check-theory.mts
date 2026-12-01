// Controleert de theoriepagina's: zetten legaal, pijlen en velden geldig, geen fout volgens Stockfish,
// en de oefening of het thema waarnaar de pagina verwijst bestaat.
// Gebruik: npm run check-theory
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { createNodeEngine } from "./node-engine.mts";
import { THEORY, type TheoryMarks } from "../src/lib/training/theory";
import { OPENINGS, POSITIONS } from "../src/lib/training/drills";
import { classify, winPercent } from "../src/lib/chess/evaluation";

await new Promise((r) => setTimeout(r, 500));
const { engine, terminate } = createNodeEngine();
const themes: string[] = JSON.parse(readFileSync("public/puzzles.json", "utf8")).themes;
const SQ = /^[a-h][1-8]$/;
let problems = 0;
const fail = (msg: string) => {
  console.log(`✗ ${msg}`);
  problems++;
};
const checkMarks = (id: string, where: string, m: TheoryMarks) => {
  for (const s of [...(m.squares ?? []), ...(m.arrows ?? []).flatMap(([a, b]) => [a, b])])
    if (!SQ.test(s)) fail(`${id} ${where}: ongeldig veld "${s}"`);
};

const only = process.argv.slice(2);
for (const t of THEORY.filter((x) => !only.length || only.includes(x.id))) {
  if (THEORY.filter((x) => x.id === t.id).length > 1) fail(`${t.id}: id komt dubbel voor`);
  if ("position" in t.practice && !POSITIONS.some((p) => "position" in t.practice && p.id === t.practice.position))
    fail(`${t.id}: oefening "${t.practice.position}" bestaat niet`);
  if ("theme" in t.practice && !themes.includes(t.practice.theme))
    fail(`${t.id}: thema "${t.practice.theme}" niet in puzzles.json`);
  if ("opening" in t.practice) {
    const drill = OPENINGS.find((o) => "opening" in t.practice && o.id === t.practice.opening);
    if (!drill) fail(`${t.id}: opening "${t.practice.opening}" bestaat niet`);
    else {
      // Hoofdlijn = eerste lijn van de oefening, zodat theorie en oefening niet uit elkaar lopen.
      if (t.steps.map((x) => x.san).join(" ") !== drill.lines[0].join(" "))
        fail(`${t.id}: hoofdlijn wijkt af van de oefening (${drill.lines[0].join(" ")})`);
      for (const v of t.variations ?? []) if (!v.idea) fail(`${t.id}: variant "${v.name}" heeft geen idee`);
      for (const step of t.steps) if (!step.why) fail(`${t.id}: ${step.san} heeft geen uitleg`);
    }
  }
  checkMarks(t.id, "start", t.start);
  const c = new Chess(t.fen);
  if (t.section !== "opening" && c.turn() !== t.side)
    fail(`${t.id}: jouw kant (${t.side}) is niet aan zet in de beginstelling`);
  for (const [i, step] of t.steps.entries()) {
    checkMarks(t.id, `zet ${i + 1}`, step);
    const fenBefore = c.fen();
    try {
      c.move(step.san);
    } catch {
      fail(`${t.id}: zet ${i + 1} "${step.san}" is illegaal`);
      break;
    }
    if (c.isGameOver()) {
      if (i < t.steps.length - 1) fail(`${t.id}: partij is na ${step.san} al afgelopen`);
      continue;
    }
    const before = await engine.analyse(fenBefore, { depth: 16 });
    const after = await engine.analyse(c.fen(), { depth: 16 });
    const mover = fenBefore.split(" ")[1] as "w" | "b";
    const { label, drop } = classify(before.lines[0].score, after.lines[0].score, mover, false);
    // Alleen afkeuren als de uitkomst verslechtert (winst → remise, remise → verlies). In beslist gewonnen
    // eindspelen springt de engine tussen "+5" en "mat in n"; dat is geen fout in de lijn.
    const outcome = (pct: number) => (pct >= 70 ? 2 : pct <= 30 ? 0 : 1);
    const worse = outcome(winPercent(after.lines[0].score, mover)) < outcome(winPercent(before.lines[0].score, mover));
    if ((label === "fout" || label === "blunder") && worse)
      fail(`${t.id}: ${step.san} is een ${label} (verlies ${drop.toFixed(2)})`);
    else if (label !== "beste" && label !== "goed" && !worse && outcome(winPercent(before.lines[0].score, mover)) === 1)
      console.log(`· ${t.id}: ${step.san} is ${label} (verlies ${drop.toFixed(2)})`);
  }
  console.log(`✓ ${t.id} (${t.steps.length} zetten)`);
}
terminate();
console.log(problems ? `\n${problems} probleem/problemen` : "\nAlles in orde");
process.exit(problems ? 1 : 0);
