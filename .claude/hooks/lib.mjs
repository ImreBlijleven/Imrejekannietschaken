// Gedeelde hulpjes voor de Claude Code-hooks van dit project.
import { execSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const STATE = join(ROOT, ".claude", ".hook-state");

export function readInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

export function git(args) {
  return execSync(`git ${args}`, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

export function getState(name) {
  const f = join(STATE, name);
  return existsSync(f) ? readFileSync(f, "utf8").trim() : "";
}

export function setState(name, value) {
  mkdirSync(STATE, { recursive: true });
  writeFileSync(join(STATE, name), value);
}

/** Voert een commando uit; geeft { ok, output } terug (output ingekort tot de laatste regels). */
export function run(cmd) {
  const r = spawnSync(cmd, { cwd: ROOT, shell: true, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  const output = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").slice(-40).join("\n");
  return { ok: r.status === 0, output };
}
