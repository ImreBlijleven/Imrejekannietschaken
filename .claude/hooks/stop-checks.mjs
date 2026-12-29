// Stop: voordat Claude klaar meldt, draaien de controles uit CLAUDE.md op wat er sinds de
// start van de sessie (of de laatste geslaagde controle) is gewijzigd. Faalt er iets, dan
// blokkeert de hook (exit 2) en krijgt Claude de foutmelding te zien.
// `npm run build` zit er bewust niet in (traag); Vercel faalt bij een kapotte build.
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, getState, git, readInput, run, setState } from "./lib.mjs";

const input = readInput();

let base;
let changed;
try {
  base = getState("base") || git("rev-parse HEAD");
  const tracked = git(`diff --name-only ${base}`).split("\n");
  const untracked = git("ls-files --others --exclude-standard").split("\n");
  changed = [...new Set([...tracked, ...untracked])].filter((f) => f && existsSync(join(ROOT, f)));
} catch {
  process.exit(0); // geen bruikbare git-status: niet blokkeren
}

const code = changed.filter((f) => /^(src|scripts)\/.*\.(ts|tsx|mts|mjs|js)$/.test(f) || f === "package.json");
const extra = [];
if (changed.includes("src/lib/training/drills.ts")) extra.push("npm run check-drills");
if (changed.includes("public/puzzles.json")) extra.push("npm run check-puzzles");
if (changed.includes("src/lib/training/theory.ts")) extra.push("npm run check-theory");
if (changed.some((f) => f === "src/lib/chess/maia-encode.ts" || f.startsWith("public/maia/"))) extra.push("npm run check-maia");

const checks = [];
if (code.length || extra.length) {
  checks.push("npm run typecheck", "npx eslint src scripts", "npm run testset -- --dry-run");
}
checks.push(...extra);
if (!checks.length) process.exit(0);

if (!existsSync(join(ROOT, "node_modules"))) {
  process.stderr.write("Controles overgeslagen: node_modules ontbreekt. Draai eerst `npm install`.\n");
  process.exit(2);
}

// Niets veranderd sinds de vorige geslaagde controle? Dan niet opnieuw draaien.
const fingerprint = createHash("sha1")
  .update(checks.join("|"))
  .update(changed.map((f) => f + readFileSync(join(ROOT, f)).length + createHash("sha1").update(readFileSync(join(ROOT, f))).digest("hex")).join("|"))
  .digest("hex");
if (getState("passed") === fingerprint) process.exit(0);

const failures = [];
for (const cmd of checks) {
  const r = run(cmd);
  if (!r.ok) failures.push(`✗ ${cmd}\n${r.output}`);
}

if (!failures.length) {
  setState("passed", fingerprint);
  process.exit(0);
}

const report = `Controles uit CLAUDE.md falen:\n\n${failures.join("\n\n")}`;
if (input.stop_hook_active) {
  // Al een keer geblokkeerd: niet eindeloos blijven blokkeren, maar wel zichtbaar waarschuwen.
  process.stdout.write(JSON.stringify({ systemMessage: `Let op: controles falen nog steeds.\n${report}` }));
  process.exit(0);
}
process.stderr.write(`${report}\n\nLos dit op voordat je klaar meldt, of leg de gebruiker uit waarom het niet kan.\n`);
process.exit(2);
