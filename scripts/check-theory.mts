// Controleert de theoriepagina's: zetten legaal, pijlen en velden geldig, geen fout volgens Stockfish,
// en de oefening of het thema waarnaar de pagina verwijst bestaat.
// Gebruik: npm run check-theory
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { createNodeEngine } from "./node-engine.mts";
import { THEORY, type TheoryMarks } from "../src/lib/training/theory";
import { OPENINGS, POSITIONS } from "../src/lib/training/drills";
import { LESSONS, bookNoteAt, lessonLines, missionMet } from "../src/lib/training/lessons";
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
  if ("lesson" in t.practice && !LESSONS.some((l) => "lesson" in t.practice && l.id === t.practice.lesson))
    fail(`${t.id}: les "${t.practice.lesson}" bestaat niet`);
  if ("lesson" in t.practice) {
    // Aanvalspagina: de modellijn volgt de theorie van de les en zet daarna elke planstap.
    const lesson = LESSONS.find((l) => "lesson" in t.practice && l.id === t.practice.lesson);
    const book = lesson ? lessonLines(lesson)[0] : [];
    const sans = t.steps.map((x) => x.san);
    if (lesson && sans.slice(0, book.length).join(" ") !== book.join(" "))
      fail(`${t.id}: modellijn begint niet met de theorie van de les`);
    const c = new Chess(t.fen);
    const met = new Set<string>();
    for (const [i, san] of sans.entries()) {
      c.move(san);
      for (const st of lesson?.steps ?? [])
        if (i >= book.length && missionMet(st, c.fen(), t.side, sans.slice(0, i + 1))) met.add(st.id);
    }
    for (const st of lesson?.steps ?? [])
      if (!met.has(st.id)) fail(`${t.id}: planstap "${st.text}" komt niet voor in de modellijn`);
  }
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
// Les-partijen: elke theoriezet heeft uitleg, elke notitie hoort bij een theorielijn, missies zijn geldig.
for (const lesson of LESSONS.filter((l) => !only.length || only.includes(l.id))) {
  const lines = lessonLines(lesson);
  if (!lines.length) fail(`les ${lesson.id}: opening "${lesson.opening}" bestaat niet`);
  // Uitleg per stelling (zoals de app hem zoekt): bij een transpositie mag de uitleg uit een andere lijn komen.
  for (const line of lines) {
    const c = new Chess();
    for (let i = 0; i < line.length; i++) {
      if (!bookNoteAt(lesson, c.fen(), line[i]))
        fail(`les ${lesson.id}: geen uitleg bij ${line.slice(0, i + 1).join(" ")}`);
      c.move(line[i]);
    }
  }
  for (const key of Object.keys(lesson.notes))
    if (!lines.some((line) => line.join(" ").startsWith(key) && line.slice(0, key.split(" ").length).join(" ") === key))
      fail(`les ${lesson.id}: notitie "${key}" hoort bij geen theorielijn`);
  for (const st of lesson.steps ?? []) {
    for (const sq of st.target) if (!SQ.test(sq)) fail(`les ${lesson.id}: ongeldig doelveld ${sq}`);
    if (st.check.kind === "stuk-op")
      for (const sq of st.check.squares) if (!SQ.test(sq)) fail(`les ${lesson.id}: ongeldig veld ${sq}`);
  }
  for (const m of lesson.missions) {
    if (m.check.kind === "toren-op-lijn" && !/^[a-h]$/.test(m.check.file)) fail(`les ${lesson.id}: ongeldige lijn`);
    if (m.check.kind === "pion-op" && !SQ.test(m.check.square)) fail(`les ${lesson.id}: ongeldig veld`);
  }
  console.log(`✓ les ${lesson.id} (${lines.length} lijnen, ${lesson.missions.length} missies)`);
}
terminate();
console.log(problems ? `\n${problems} probleem/problemen` : "\nAlles in orde");
process.exit(problems ? 1 : 0);
