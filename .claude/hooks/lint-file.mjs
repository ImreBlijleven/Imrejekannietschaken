// PostToolUse (Edit/Write): lint direct het bestand dat net is gewijzigd.
import { existsSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { ROOT, readInput, run } from "./lib.mjs";

const file = readInput().tool_input?.file_path;
if (!file) process.exit(0);
const rel = relative(ROOT, isAbsolute(file) ? file : join(ROOT, file));
if (!/^(src|scripts)\/.*\.(ts|tsx|mts|mjs|js)$/.test(rel)) process.exit(0);
if (!existsSync(join(ROOT, "node_modules", ".bin", "eslint"))) process.exit(0);

const r = run(`npx eslint "${rel}"`);
if (r.ok) process.exit(0);
process.stderr.write(`eslint vindt problemen in ${rel}:\n${r.output}\n`);
process.exit(2);
