# ♞ Schaakcoach

Speel tegen Stockfish, krijg na elke zet een beoordeling en stel vragen aan een AI-coach. De coach mag alleen
praten over wat Stockfish heeft berekend, dus geen verzonnen varianten. De app houdt ook bij welke soorten fouten
je vaak maakt.

## Functies

- **Spelen tegen Stockfish** met een Elo-slider (400–3000), als wit of zwart.
- **Of tegen een menselijke tegenstander: Maia-2** ([CSSLab, MIT](https://github.com/CSSLab/maia2)), een netwerk dat
  zetten voorspelt zoals mensen van een bepaalde rating ze spelen (niveaus van onder 1100 tot 2000+). Het draait in de
  browser met onnxruntime-web (fp16, ±42 MB + runtime ±15 MB, één keer gedownload en daarna bewaard). Maia-2 is getraind
  zonder de eerste 10 zetten van elke partij; daarom speelt de tegenstander in de opening een theoriezet uit de
  openingslijnen van de app, of anders Stockfish op dezelfde Elo, en vanaf zet 11 Maia. Bedenktijd: langer als Maia twijfelt.
  `npm run check-maia` vergelijkt de koppeling met referenties uit de officiële Python-implementatie.
- **Trainingsmodus**: beoordeling na elke zet (Beste / Goed / Onnauwkeurig / Fout / Blunder), pauze na een fout
  en zet terugnemen. **Partijmodus**: zonder hulp spelen, analyse na afloop.
- **Coach-chat** per zet. Noem je een zet in je vraag ("wat als Nf3?"), dan analyseert Stockfish die eerst.
- **Foutpatronen**: elke fout wordt met vaste regels ingedeeld (stuk laten hangen, vork toegelaten, mat gemist,
  enz.) en opgeslagen. Op de pagina *Patronen* zie je je zwakke punten en kun je ze bespreken.
- **Overzicht na de partij**: nauwkeurigheid, grafiek van je winstkans, je grootste fouten met pijlen op het bord.
- **Winstkansbalk** onder het bord die na elke zet meeschuift.
- **Pijlen tekenen** (potlood): tik twee velden voor een pijl, of twee keer hetzelfde veld voor een ring. Op de
  computer kan het ook met rechtermuisknop slepen. De tekening verdwijnt na je volgende zet.
- **Hints** (lampje) in de trainingsmodus en bij Oefenen; bij "Zonder hulp" aan te zetten met "Hints toestaan"
  (het aantal gebruikte hints staat bij de uitslag): idee → stuk → zet, bepaald met vaste regels
  (`src/lib/training/hints.ts`), niet door het taalmodel.
- **Opening leren** (10 openingen, met wit of zwart): je speelt de opening tegen Stockfish op je eigen Elo. Zolang de
  theorie loopt speelt de tegenstander theorie met wisselende varianten, en legt de coach elke zet uit, vooraf het
  idee van jouw volgende zet ("Jouw zet: …") en achteraf de zet van de tegenstander. Boven het bord staat de naam van
  de variant. Verlaat je de theorie, dan zegt de coach wat gebruikelijk is; met *Begeleid* pauzeert de partij als je
  zet niet goed is (terugnemen kan). De theorie wordt herkend aan de **stelling**, niet aan de zettenvolgorde: een
  andere volgorde naar dezelfde stelling telt als theorie, en kom je later via een transpositie terug in de lesstof,
  dan gaat de coach verder met de theorie. Buiten de theorie blijft de coach meepraten: wat de zet van de tegenstander
  doet, bij een zwakke zet wat beter was, en (met *Begeleid*) vooraf een idee voor je volgende zet ("Hoe kun je druk
  zetten op b5?"). Daarna speel je nog 12 zetten; geslaagd als je dan niet duidelijk slechter staat. Theorie volgen
  zonder zwakke afwijking geeft sterren.
  Daarnaast eindspelsituaties met een doel: mat zetten, promoveren of **remise houden** (geslaagd bij remise of na
  30 overleefde zetten tegen Stockfish op volle sterkte), o.a. Lucena, Philidor, oppositie en mat met twee lopers.
- **Train 10 minuten**: een dagelijkse mix van herkansingen, herhalingen en nieuwe puzzels in je zwakke thema's,
  met een teller voor dagen op rij (per apparaat).
- **Middenspel**: typische stellingen (geïsoleerde damepion, minderheidsaanval, Drakenvariant, Frans, Koningsindisch).
  Speel 10 zetten tegen Stockfish; geslaagd als je winstkans niet meer dan 10 procentpunten daalt.
- **Valstrikken**: de tegenstander loopt in een bekende val (Legal, Blackburne Shilling, Noah's Ark, Lasker, Englund,
  Olifantenval) en jij straft af; of je ontwijkt er een (herdersmat afslaan).
- **Herkansing**: je eigen fouten en blunders komen terug als opgave ("vind de betere zet"). Met gespreide
  herhaling: goed → na 1, 3, 7, 16… dagen terug; fout → binnen 10 minuten opnieuw.
  Puzzels die je in één keer goed oplost komen niet terug; alleen puzzels die je fout had worden herhaald.
- **Tactiek en Verdedigen**: 1.506 puzzels uit de Lichess-puzzeldatabase (CC0) in 13 thema's (vork, penning, spies,
  mat in 2, verdedigen, …), gekozen rond je puzzelrating. "Voor jou" kiest thema's die bij je foutpatronen passen.
- **Theorie**: per eindspel, tactiekthema en opening een pagina met kern, doel, een bord om zet voor zet door te
  bladeren (met uitleg per zet) en "Onthoud"-punten. Bij openingen ook alle varianten met hun idee.
- **Coach boven het bord**: in een les of aanval staat de belangrijkste uitleg kort (max. drie regels, uit te klappen)
  boven het bord, en het bord past zich aan de schermhoogte aan, zodat je niet hoeft te scrollen.
- **Aanval oefenen** (nu: Pillsbury-aanval): je speelt de opening met de coach naar de juiste structuur, daarna
  leidt de coach je **vooraf** door het plan (Bd3, rokeren, Ne5, f4, Qf3, Qh3). Vóór elke zet zie je de huidige
  stap met uitleg, het doelveld op het bord, en met *Begeleid* rekent Stockfish vooraf na of de stap nu kan:
  *kan nu*, *nog niet* (met wat de tegenstander dan doet: materiaal of alleen een slechtere stelling), of *nog niet
  bereikbaar* (met een route in twee zetten). Stappen die niet meer kunnen (stuk geruild) vervallen; je kunt een
  stap ook zelf overslaan. Geslaagd als alle stappen gezet zijn en je daarna niet slechter staat (≥ 55%).
  Het hele plan staat ook als modellijn op een theoriepagina.
- **Backup**: export/import als JSON-bestand.

## Hoe de coach eerlijk blijft

1. **Stockfish** (in je browser) beoordeelt elke zet. De labels gebruiken de winstkans-drempels van Lichess
   ([Advice.scala](https://github.com/lichess-org/lila/blob/master/modules/tree/src/main/Advice.scala),
   [nauwkeurigheid](https://lichess.org/page/accuracy)).
2. **Regels in code** bepalen het type fout (`src/lib/chess/patterns.ts`), niet het taalmodel.
3. Het **taalmodel** krijgt alleen die feiten en legt ze uit in gewone taal.
4. **Controle achteraf** (`src/lib/coach/validate.ts`): elke zet en evaluatie in het antwoord wordt vergeleken met
   de engine-feiten. Bij afwijkingen moet het model het antwoord één keer herschrijven. Lukt dat niet, dan zie je
   een ⚠️-waarschuwing.

## Starten

Vereist: Node.js 20 of nieuwer.

```bash
npm install            # kopieert ook de Stockfish-engine naar public/stockfish
cp .env.example .env.local
# vul minstens GROQ_API_KEY of GEMINI_API_KEY in
npm run dev
```

Open http://localhost:3000.

### Gratis AI-sleutels

| Aanbieder | Sleutel | Standaardmodel |
|---|---|---|
| Groq (aanbevolen) | https://console.groq.com/keys | `openai/gpt-oss-120b` |
| Google Gemini (reserve) | https://aistudio.google.com/apikey | `gemini-flash-lite-latest` |
| OpenRouter | https://openrouter.ai/keys | `openrouter/free` |
| Ollama (lokaal) | geen sleutel nodig | `gpt-oss:20b` |

Gratis limieten veranderen vaak. Controleer ze in je eigen account. Let op: op de gratis tier van Gemini mag
Google je gegevens gebruiken om producten te verbeteren ([voorwaarden](https://ai.google.dev/gemini-api/terms)).

## Op je telefoon

De app is gemaakt voor de telefoon. Je doet een zet door op een stuk te tikken en daarna op een veld (de legale
velden krijgen een stip), of door te slepen. De menubalk staat onderaan.

**Als app installeren** (schermvullend, met een eigen icoon op je beginscherm):
- iPhone (Safari): deelknop → *Zet op beginscherm*
- Android (Chrome): menu ⋮ → *App installeren* of *Toevoegen aan startscherm*

Op een telefoon gebruikt Stockfish standaard diepte 12 in plaats van 14, omdat dat sneller is. Je kunt dit
aanpassen bij *Instellingen*.

Je telefoon moet de app kunnen bereiken, dus zet hem online (zie *Online zetten*). Je kunt hem ook thuis via wifi
gebruiken met `npm run dev -- -H 0.0.0.0`; open dan `http://<ip-van-je-computer>:3000` op je telefoon.

## Modellen vergelijken (testset)

```bash
npm run testset              # alle aanbieders in COACH_PROVIDERS
npm run testset -- --dry-run # alleen Stockfish/regels, zonder taalmodel
```

Dit analyseert 10 bekende fouten (`scripts/testset-positions.mts`), stelt elk model dezelfde vraag en schrijft
`testset-resultaat.md`, met per model hoeveel antwoorden de controle haalden. Lees de uitleg daarnaast zelf: de
controle vangt verzonnen zetten, maar niet of de uitleg goed is.

## Oefeningen toevoegen

Openingen en situaties staan in `src/lib/training/drills.ts`. Een opening is een lijst theorie-lijnen (SAN); samen
vormen ze een boom. `variations` geeft namen aan beginreeksen; de langste passende reeks wordt getoond. Controleer na het toevoegen met:

```bash
npm run check-drills   # elke zet legaal en geen fout volgens Stockfish; situaties winnend
npm run check-theory   # theorie en lessen: zetten legaal, pijlen geldig, geen fout volgens Stockfish, uitleg bij elke theoriezet
```

## Puzzels bijwerken

`public/puzzles.json` is een selectie uit de [Lichess-puzzeldatabase](https://database.lichess.org/) (CC0). Opnieuw
selecteren: zie de uitleg bovenin `scripts/select-puzzles.py`. Controleren met `npm run check-puzzles` (steekproef:
klopt de oplossing volgens onze Stockfish).

## Online zetten (Vercel)

1. Importeer de repository op https://vercel.com/new.
2. Zet de variabelen uit `.env.example` bij *Environment Variables*, en ook `COACH_ACCESS_TOKEN`, zodat anderen
   je gratis limiet niet kunnen opmaken.
3. Vul hetzelfde wachtwoord in op de pagina *Instellingen* in de app.

## Opslag

Alles staat in **IndexedDB** in je browser (via [Dexie](https://dexie.org)). De app gebruikt een eigen
opslaglaag (`src/lib/db/repository.ts`), en elk record heeft een UUID, `updatedAt` en `schemaVersion`. Daardoor
kan later een Supabase-variant naast of in plaats van de browseropslag komen, met synchronisatie tussen
apparaten. Tot die tijd: maak af en toe een backup via *Instellingen*.

## Structuur

```
src/lib/chess/    engine (UCI), evaluaties/labels, foutpatronen
src/lib/coach/    feiten, prompt, controle, AI-aanbieders
src/lib/db/       datamodel en opslag (IndexedDB)
src/lib/client/   spelverloop en analyse in de browser
src/components/   UI (bord, chat, zettenlijst, patronen, partijen)
src/app/api/coach server-route naar het taalmodel (API-sleutels blijven op de server)
scripts/          Stockfish kopiëren, testset
```

## Bekende beperkingen

- Promotie gaat altijd naar een dame.
- Elo vanaf 1320 gebruikt Stockfish' eigen sterktestand (`UCI_LimitStrength`/`UCI_Elo`). Die is gekalibreerd
  tegen andere engines ([Stockfish-docs](https://official-stockfish.github.io/docs/stockfish-wiki/UCI-&-Commands.html))
  en niet tegen ratings op Lichess of Chess.com. Hij is ook bedoeld voor langere bedenktijd dan de app gebruikt.
  Onder 1320 is het een eigen, niet gekalibreerde benadering: af en toe een willekeurige zet.
- De browser gebruikt de *lite*-versie van Stockfish (≈2 MB). Die is veel sterker dan elke mens, maar zwakker dan
  de volledige engine.
- De patroonregels zijn eenvoudig. Een fout die alleen een pion kost, of een tactiek die pas na meer dan 8 halve
  zetten materiaal wint, valt in de algemene categorie (opening / middenspel / eindspel).
- Zetten staan in Engelse notatie (N, B, R, Q). In je vraag mag je ook Nederlandse letters gebruiken (P, L, T, D).
- Trillen bij een fout werkt alleen op Android. Safari op de iPhone ondersteunt dat niet.

## Licenties

Het paard in het app-icoon is gebaseerd op de schaakstukken van Colin M.L. Burnett
([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)). Stockfish valt onder de GPLv3.
