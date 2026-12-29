// PreToolUse (Bash): vangnet voor git.
// - Commit met een .env-bestand erin: geweigerd (geheimen horen niet in git).
// - Push naar main/test of een force-push: eerst toestemming van de gebruiker vragen.
import { git, readInput } from "./lib.mjs";

const cmd = String(readInput().tool_input?.command ?? "");

function decide(permissionDecision, permissionDecisionReason) {
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision, permissionDecisionReason } }),
  );
  process.exit(0);
}

if (/\bgit\b[^;&|]*\bcommit\b/.test(cmd)) {
  let staged = [];
  try {
    staged = git("diff --cached --name-only").split("\n");
  } catch {
    // geen git-status: niet blokkeren
  }
  const secrets = staged.filter((f) => /(^|\/)\.env(?!\.example$)[\w.-]*$/.test(f));
  if (secrets.length) decide("deny", `Commit bevat een .env-bestand (${secrets.join(", ")}). Geheimen horen niet in git.`);
}

// .env* staat in .gitignore; alleen `git add -f` kan het er toch in krijgen.
if (/\bgit\s+add\b[^;&|\n]*\s(-f|--force)\b[^;&|\n]*\.env(?!\.example\b)/.test(cmd)) {
  decide("deny", "Geforceerd toevoegen van een .env-bestand. Geheimen horen niet in git.");
}

if (/\bgit\b[^;&|]*\bpush\b/.test(cmd)) {
  if (/(^|\s)(-f|--force(-with-lease)?)(\s|=|$)/.test(cmd)) decide("ask", "Force-push: alleen met uitdrukkelijke toestemming.");
  if (/(\s|:)(main|test)(\s|$)/.test(cmd)) decide("ask", "Push naar main of test: alleen met uitdrukkelijke toestemming.");
}

process.exit(0);
