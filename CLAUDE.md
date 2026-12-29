@AGENTS.md

# Schaakcoach – notities voor ontwikkeling

## Regels
- UI-taal: Nederlands. Zetten in Engelse SAN. De app wordt vooral op de telefoon gebruikt.
- Het taalmodel beoordeelt nooit zelf; feiten komen uit Stockfish (`src/lib/chess`) en worden gecontroleerd in `src/lib/coach/validate.ts`.
- Theorie- en variantherkenning gaat op positie (FEN-sleutel), niet op zetvolgorde, zodat transposities werken (`src/lib/training/lessons.ts`, `src/lib/training/book.ts`).
- Maia-2 is getraind zonder de eerste 10 zetten: tot en met zet 10 speelt de tegenstander een boekzet of Stockfish, daarna Maia (`MAIA_FROM_MOVE` in `src/lib/client/game-flow.ts`).
- De CoachStrip boven het bord heeft een vaste hoogte en scrollt zelf, zodat het bord niet verspringt. Geen inhoud toevoegen die de hoogte laat meegroeien.
- Geen geheimen in code of commits; sleutels alleen via omgevingsvariabelen (`.env.example` als voorbeeld).

## Controle
- Altijd: `npm run typecheck`, `npx eslint src scripts`, `npm run build`, `npm run testset -- --dry-run`.
- Na wijzigingen in `src/lib/training/drills.ts`: `npm run check-drills`.
- Na het bijwerken van `public/puzzles.json`: `npm run check-puzzles`.
- Na wijzigingen in `src/lib/training/theory.ts`: `npm run check-theory`.
- Na wijzigingen in `src/lib/chess/maia-encode.ts` of `public/maia/`: `npm run check-maia`.
- Controleer exitcodes per commando, niet via een pipe die de status verbergt.
- Hooks (`.claude/settings.json`, scripts in `.claude/hooks/`) draaien deze controles automatisch bij Stop, linten elk bewerkt bestand en vragen toestemming bij push naar `main`/`test` of force-push. `npm run build` draait niet automatisch: zelf doen.

## Onderhoud van dit bestand
- Alleen regels en valkuilen die niet uit de code af te lezen zijn; uitleg over features hoort in de README.
- Toevoegen: als de gebruiker iets twee keer corrigeert, of een fout uit een niet-voor-de-hand-liggende oorzaak kwam.
- Snoeien: regels die verouderd zijn of die de code/checks al afdwingen.
- Na elke afgeronde feature: kort nagaan of hier iets bij of af moet, en dat als voorstel aan de gebruiker voorleggen (niet stilzwijgend wijzigen).
- Houd het onder ±50 regels.
