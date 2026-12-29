// SessionStart: onthoud de commit waarop deze container begon, zodat de Stop-hook
// weet welke bestanden sindsdien zijn gewijzigd (ook als ze al gecommit zijn).
import { getState, git, setState } from "./lib.mjs";

try {
  if (!getState("base")) setState("base", git("rev-parse HEAD"));
} catch {
  // geen git-repo of geen commits: niets te doen
}
