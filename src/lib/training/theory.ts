// Theoriepagina's per oefenonderdeel. De zetten, pijlen en velden worden gecontroleerd door
// scripts/check-theory.mts (legaal en geen fout volgens Stockfish). De "waarom"-teksten zijn handgeschreven
// schaaktheorie; die kan de engine niet controleren. De "wat"-regel per zet maakt de app zelf met chess.js.

import { OPENINGS, type Side } from "./drills";
import { OPENING_THEORY } from "./opening-theory";

/** Pijl op het bord: "plan" = wat je wilt bereiken, "dreiging" = gevaar of aanval, "idee" = mogelijke zet. */
export type TheoryArrow = [from: string, to: string, kind?: "plan" | "dreiging" | "idee"];

export interface TheoryMarks {
  arrows?: TheoryArrow[];
  squares?: string[]; // gemarkeerde velden
}

export interface TheoryStep extends TheoryMarks {
  san: string;
  why?: string; // bij zetten van de tegenstander mag de uitleg ontbreken; dan staat alleen de "wat"-regel er
}

export interface TheoryPage {
  id: string;
  section: "eindspel" | "tactiek" | "opening" | "aanval";
  title: string;
  core: string; // samenvatting van de techniek in 1-2 zinnen
  goal: string; // hoofddoel in één zin
  fen: string;
  side: Side; // jouw kant (bepaalt de bordrichting)
  start: TheoryMarks & { text: string }; // uitleg bij de beginstelling
  steps: TheoryStep[];
  remember: string[];
  practice: Practice;
  variations?: { name: string; moves: string[]; idea: string }[]; // alleen bij openingen
  lichessId?: string; // stelling komt uit deze Lichess-puzzel (CC0)
}

export type Practice = { position: string } | { theme: string } | { opening: string } | { lesson: string };

/** Korte schrijfwijze voor een stap. */
const s = (san: string, why?: string, marks: TheoryMarks = {}): TheoryStep => ({ san, why, ...marks });

const OTHER: TheoryPage[] = [
  {
    id: "lucena",
    section: "eindspel",
    title: "Lucena: de brug bouwen",
    core: "De belangrijkste winstmethode in het toreneindspel met één pion. Je koning staat voor zijn pion, maar komt er niet uit zonder steeds schaak te krijgen. Met je toren bouw je een 'brug' die de schaakjes blokkeert.",
    goal: "Je koning uit de hoek halen en de pion laten promoveren, ondanks de schaakjes van de zwarte toren.",
    fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
    side: "w",
    start: {
      text: "Je koning op b8 zit opgesloten voor zijn eigen pion. De zwarte koning houdt c7 en c8 in de gaten, en de zwarte toren op de a-lijn staat klaar om schaak te geven zodra je koning de hoek uit loopt.",
      squares: ["b8", "b7"],
      arrows: [["d8", "c7", "dreiging"]],
    },
    steps: [
      {
        san: "Rd1+",
        why: "Eerst de zwarte koning wegjagen. Je toren snijdt hem af op de d-lijn, zodat hij niet meer naar de pion kan.",
        arrows: [["d1", "d8", "plan"]],
      },
      {
        san: "Ke7",
        why: "Zwart moet opzij. De d-lijn is nu voor de zwarte koning afgesloten.",
      },
      {
        san: "Rd4",
        why: "De brug: je toren gaat naar de vierde rij. Later schuift hij naar b4 om de schaakjes langs de b-lijn te blokkeren.",
        arrows: [["d4", "b4", "plan"]],
      },
      {
        san: "Ra1",
        why: "Zwart kan niets doen tegen het plan en wacht af.",
      },
      {
        san: "Kc7",
        why: "Nu loopt je koning de hoek uit. Vanaf c7 dekt hij de pion nog steeds.",
        squares: ["b8"],
      },
      {
        san: "Rc1+",
        why: "Zwart begint schaak te geven, want anders loopt de pion door naar b8.",
        arrows: [["c1", "c7", "dreiging"]],
      },
      {
        san: "Kb6",
        why: "Je koning loopt naar beneden, richting je toren op de vierde rij.",
        arrows: [["b6", "b5", "plan"]],
      },
      {
        san: "Rb1+",
        why: "Weer schaak, nu langs de b-lijn.",
        arrows: [["b1", "b6", "dreiging"]],
      },
      {
        san: "Kc6",
        why: "Opzij stappen. De pion op b7 blijft gedekt door je koning.",
      },
      {
        san: "Rc1+",
        why: "Zwart blijft schaak geven; iets anders helpt niet.",
        arrows: [["c1", "c6", "dreiging"]],
      },
      {
        san: "Kb5",
        why: "Je koning staat nu naast de vierde rij, precies waar de brug komt.",
        arrows: [["d4", "b4", "plan"]],
      },
      {
        san: "Rb1+",
        why: "Het laatste schaak.",
        arrows: [["b1", "b5", "dreiging"]],
      },
      {
        san: "Rb4",
        why: "De brug is klaar: je toren blokkeert de b-lijn en wordt door je koning gedekt. Zwart heeft geen schaakjes meer en de pion promoveert.",
        squares: ["b4", "b8"],
      },
    ],
    remember: [
      "Snijd eerst de vijandelijke koning af met je toren.",
      "Zet je toren op de vierde rij, klaar om tussen te schuiven.",
      "Loop met je koning naar je toren; bij het laatste schaak blokkeert de toren.",
    ],
    practice: { position: "lucena" },
  },
  {
    id: "fork",
    section: "tactiek",
    title: "Vork",
    core: "Bij een vork valt één stuk twee vijandelijke stukken tegelijk aan. De tegenstander kan er maar één redden.",
    goal: "Materiaal winnen door twee doelen tegelijk aan te vallen, het liefst met schaak, zodat de tegenstander geen tijd heeft om allebei te redden.",
    fen: "r3kb2/pp3ppp/8/1N6/8/8/PPP2PPP/R3K3 w - - 0 1",
    side: "w",
    start: {
      text: "Kijk naar de zwarte koning op e8 en de toren op a8. Vanaf c7 kan je paard ze allebei aanvallen, en niemand verdedigt dat veld.",
      squares: ["c7", "e8", "a8"],
      arrows: [["b5", "c7", "idee"]],
    },
    steps: [
      {
        san: "Nc7+",
        why: "Het paard geeft schaak en valt tegelijk de toren aan. Dat is de vork.",
        arrows: [
          ["c7", "e8", "dreiging"],
          ["c7", "a8", "dreiging"],
        ],
      },
      {
        san: "Kd7",
        why: "Schaak moet eerst opgelost worden. Zwart heeft geen zet die de koning redt en tegelijk de toren dekt.",
        arrows: [["c7", "a8", "dreiging"]],
      },
      {
        san: "Nxa8",
        why: "Je slaat de toren en staat een hele toren voor.",
        squares: ["a8"],
      },
    ],
    remember: [
      "Zoek twee doelen die je met één zet tegelijk kunt raken: de koning, de dame, een toren of ongedekte stukken.",
      "Een vork met schaak is het sterkst: de tegenstander moet eerst de koning redden.",
      "Het paard is de bekendste vorker, maar pionnen, dames en andere stukken kunnen het ook.",
    ],
    practice: { theme: "fork" },
  },
  {
    id: "mat-dame",
    section: "eindspel",
    title: "Mat met dame",
    core: "Met dame en koning tegen een kale koning zet je altijd mat. De dame bouwt een kooi die steeds kleiner wordt; je eigen koning helpt bij het laatste stuk.",
    goal: "De vijandelijke koning naar de rand drijven en daar mat zetten, zonder pat te geven.",
    fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1",
    side: "w",
    start: {
      text: "De zwarte koning staat midden op het bord. Je dame kan hem niet alleen mat zetten: eerst sluit je hem op in een steeds kleinere kooi.",
      squares: ["e5"],
    },
    steps: [
      s("Qd3", "De dame sluit de d-lijn en de derde rij af. De zwarte koning zit nu in een kooi rechtsboven.", {
        arrows: [
          ["d3", "d8", "plan"],
          ["d3", "h3", "plan"],
        ],
      }),
      s("Ke6"),
      s("Qd4", "De kooi wordt kleiner: nu is ook de vierde rij dicht.", {
        arrows: [
          ["d4", "h4", "plan"],
          ["d4", "d8", "plan"],
        ],
      }),
      s("Kf5"),
      s("Kd2", "De dame houdt de kooi dicht; nu komt je koning erbij. Zonder koning lukt het mat niet.", {
        arrows: [["d2", "d4", "idee"]],
      }),
      s("Ke6"),
      s("Kc3", "Koning verder naar voren."),
      s("Ke7"),
      s("Qd5", "Weer een rij erbij: de koning zit nu boven de vijfde rij en rechts van de d-lijn.", {
        arrows: [["d5", "h5", "plan"]],
      }),
      s("Kf6"),
      s("Kd4", "Je koning dekt de dame en loopt mee naar voren."),
      s("Kg6"),
      s("Qe5", "De dame staat een paardensprong van de koning af. Zo ontneemt ze veel velden zonder schaak te geven.", {
        arrows: [
          ["e5", "e8", "plan"],
          ["e5", "h5", "plan"],
        ],
      }),
      s("Kf7"),
      s("Ke4", "Je koning komt dichterbij."),
      s("Kf8"),
      s(
        "Qc7",
        "De koning staat op de achterste rij. De dame sluit de zevende rij af, zodat hij daar niet meer weg kan.",
        {
          arrows: [["c7", "h7", "plan"]],
        },
      ),
      s("Kg8"),
      s(
        "Kf5",
        "Nu alleen nog je koning erbij. Let op: de zwarte koning moet altijd een zet houden, anders is het pat.",
        {
          squares: ["g8", "h8", "f8"],
        },
      ),
      s("Kh8"),
      s("Kf6", "Je koning staat klaar om het matveld te dekken."),
      s("Kg8"),
      s("Qg7#", "Mat: de dame geeft schaak en wordt gedekt door je koning.", { squares: ["g7", "g8"] }),
    ],
    remember: [
      "Maak de kooi met de dame steeds een rij of lijn kleiner.",
      "Staat de koning op de rand, haal dan je eigen koning erbij.",
      "Controleer voor elke damezet of de koning nog een zet heeft: anders is het pat.",
    ],
    practice: { position: "mat-dame" },
  },
  {
    id: "mat-toren",
    section: "eindspel",
    title: "Mat met toren",
    core: "Met toren en koning zet je ook altijd mat, maar het duurt langer. De toren snijdt de koning af, je eigen koning duwt hem terug, en op de rand volgt het mat.",
    goal: "De vijandelijke koning met toren en koning samen naar de rand duwen en daar mat zetten.",
    fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1",
    side: "w",
    start: {
      text: "Eén toren kan de koning niet alleen opsluiten: hij snijdt telkens één rij of lijn af. Je eigen koning moet meehelpen.",
      squares: ["e5"],
    },
    steps: [
      s("Ra4", "De toren sluit de vierde rij af. De zwarte koning zit nu boven die rij.", {
        arrows: [["a4", "h4", "plan"]],
      }),
      s("Kd6"),
      s("Re4", "Nu ook de e-lijn dicht: de koning zit in een kooi linksboven.", { arrows: [["e4", "e8", "plan"]] }),
      s("Kc6"),
      s("Re5", "De kooi wordt een rij kleiner. De toren staat ver weg van de koning, dus die kan hem niet slaan.", {
        arrows: [["e5", "a5", "plan"]],
      }),
      s("Kd6"),
      s("Rf5", "De toren gaat opzij, zodat de koning hem niet aanvalt, en houdt de vijfde rij dicht.", {
        arrows: [["f5", "a5", "plan"]],
      }),
      s("Ke7"),
      s("Kd2", "Nu komt je koning erbij. De toren alleen kan de koning niet verder terugduwen."),
      s("Ke6"),
      s("Rc5", "De koning viel de toren aan. De toren ontwijkt over de vijfde rij en houdt die rij dicht.", {
        arrows: [["c5", "h5", "plan"]],
      }),
      s("Kd7"),
      s("Kc3", "Koning naar voren."),
      s("Kd8"),
      s("Rc6", "Weer een rij erbij: nu is de zesde rij dicht.", { arrows: [["c6", "h6", "plan"]] }),
      s("Ke8"),
      s(
        "Rc7",
        "De koning staat op de achterste rij en de toren sluit de zevende rij af. Nu moet je koning het afmaken.",
        {
          arrows: [["c7", "h7", "plan"]],
        },
      ),
      s("Kf8"),
      s("Kd4", "Je koning loopt naar de zwarte koning toe."),
      s("Ke8"),
      s("Kd5"),
      s("Kd8"),
      s("Kd6", "Je koning staat op de zesde rij, recht onder de zwarte koning."),
      s("Ke8"),
      s(
        "Ke6",
        "Je koning blijft tegenover de zwarte koning staan (oppositie). Zo kan die niet terug naar het midden.",
        {
          squares: ["e6", "e8"],
        },
      ),
      s("Kf8"),
      s("Re7", "De toren gaat naar de e-lijn en neemt de koning nog meer velden af.", {
        arrows: [["e7", "h7", "plan"]],
      }),
      s("Kg8"),
      s("Kf6", "Je koning volgt de zwarte koning."),
      s("Kf8"),
      s(
        "Re5",
        "Een wachtzet: de toren blijft op de e-lijn. Zwart moet nu een zet doen en komt terecht waar je hem mat kunt zetten.",
      ),
      s("Kg8"),
      s("Rh5", "De toren gaat naar de h-lijn en dreigt mat op h8.", { arrows: [["h5", "h8", "dreiging"]] }),
      s("Kf8"),
      s("Rh8#", "Mat: de toren geeft schaak over de achterste rij en je koning dekt e7, f7 en g7.", {
        squares: ["h8", "f8"],
      }),
    ],
    remember: [
      "Snijd de koning af met de toren en houd de toren ver van de vijandelijke koning.",
      "De toren duwt niet alleen: je eigen koning moet meelopen.",
      "Staan de koningen tegenover elkaar met de vijandelijke koning op de rand, dan geeft de toren mat.",
      "Geen goede torenzet? Doe een wachtzet langs de lijn.",
    ],
    practice: { position: "mat-toren" },
  },
  {
    id: "pion-promoveren",
    section: "eindspel",
    title: "Pion naar de overkant",
    core: "Met koning en pion tegen koning win je als jouw koning vóór de pion staat en de velden ervoor beheerst. De pion loopt pas als de koning de weg heeft vrijgemaakt.",
    goal: "Je koning voor de pion zetten en de pion veilig naar de achterste rij brengen.",
    fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
    side: "w",
    start: {
      text: "Je koning staat al vóór de pion, op de zesde rij. Dat is de sleutel: vanaf hier win je altijd, wie er ook aan zet is.",
      squares: ["e6", "e8"],
    },
    steps: [
      s("Kf6", "Je koning gaat opzij naar f6 en beheerst e7 en f7. De pion staat er niet in de weg.", {
        arrows: [["f6", "f7", "plan"]],
      }),
      s("Kd8"),
      s("Kf7", "Nu beheerst je koning e8, het promotieveld. Zwart kan de pion niet meer tegenhouden.", {
        squares: ["e8"],
      }),
      s("Kd7"),
      s("e6+", "De pion loopt door, met schaak. Je koning dekt alle velden voor de pion.", {
        arrows: [["e6", "e8", "plan"]],
      }),
      s("Kd6"),
      s("e7", "Nog één stap."),
      s("Kd7"),
      s("e8=Q+", "De pion promoveert tot dame. Daarna volgt mat met de dame."),
    ],
    remember: [
      "Je koning hoort vóór de pion, niet erachter.",
      "Laat eerst je koning de velden voor de pion veroveren; daarna loopt de pion.",
      "Staat je koning op de zesde rij vóór de pion, dan win je altijd.",
    ],
    practice: { position: "pion-promoveren" },
  },
  {
    id: "dame-tegen-pion",
    section: "eindspel",
    title: "Dame tegen pion op de 7e rij",
    core: "Een pion op de zevende rij, gesteund door zijn koning, houdt de dame niet zomaar tegen. Met schaakjes en penningen dwing je de koning vóór zijn pion; dan heb je één tempo om je eigen koning te laten naderen.",
    goal: "Promotie voorkomen, de koning vóór zijn pion dwingen en met je koning dichterbij komen tot het mat.",
    fen: "7Q/8/8/8/8/1K6/4pk2/8 w - - 0 1",
    side: "w",
    start: {
      text: "Zwart dreigt e1=Q. Je koning staat ver weg, dus de dame moet het eerst alleen doen.",
      arrows: [["e2", "e1", "dreiging"]],
    },
    steps: [
      s("Qh4+", "Schaak. De dame komt dichterbij en houdt e1 in de gaten.", { arrows: [["h4", "e1", "plan"]] }),
      s("Kf1"),
      s("Qf4+", "Weer schaak; de dame nadert de pion.", { arrows: [["f4", "f1", "dreiging"]] }),
      s("Kg2"),
      s("Qe3", "De dame valt de pion aan en beheerst e1. Promoveren kan niet meer.", {
        arrows: [
          ["e3", "e2", "dreiging"],
          ["e3", "e1", "plan"],
        ],
      }),
      s("Kf1"),
      s("Qf3+", "Schaak van opzij. De koning moet nu vóór de pion of de pion in de steek laten.", {
        arrows: [["f3", "f1", "dreiging"]],
      }),
      s("Ke1", "Zwart zet de koning vóór de pion. Nu kan de pion even niet verder."),
      s(
        "Kc3",
        "Dit is je tempo: je koning komt een stap dichterbij. Pas op voor Kc2: dan heeft zwart geen zet meer en is het pat.",
        {
          squares: ["c2"],
        },
      ),
      s("Kd1"),
      s("Qd3+", "Schaak: de koning moet weer terug vóór de pion.", { arrows: [["d3", "d1", "dreiging"]] }),
      s("Ke1"),
      s("Qf5", "De dame gaat opzij en laat de koning alleen d1. Daar staat hij in een matnet.", { squares: ["d1"] }),
      s("Kd1"),
      s("Qb1#", "Mat: de dame geeft schaak over de eerste rij en je koning dekt c2 en d2."),
    ],
    remember: [
      "Geef schaak of val de pion aan zodat de koning vóór zijn pion moet.",
      "Staat de koning vóór de pion, dan kan je koning één stap dichterbij.",
      "Let steeds op pat: de koning moet een zet over houden.",
      "Tegen een loper- of torenpion werkt dit niet altijd: daar dreigt pat.",
    ],
    practice: { position: "dame-tegen-pion" },
  },
  {
    id: "mat-twee-lopers",
    section: "eindspel",
    title: "Mat met twee lopers",
    core: "Twee lopers naast elkaar vormen een muur die de koning niet over kan. Samen met je koning drijf je hem naar een hoek, want alleen daar is mat mogelijk.",
    goal: "De vijandelijke koning naar een hoek drijven en daar mat zetten met lopers en koning samen.",
    fen: "8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1",
    side: "w",
    start: {
      text: "Eén loper bestrijkt alleen velden van één kleur. Twee lopers naast elkaar sluiten samen een hele schuine strook af.",
      squares: ["c1", "f1"],
    },
    steps: [
      s("Be3", "De loper komt naar het midden en neemt de koning velden af.", { arrows: [["e3", "a7", "plan"]] }),
      s("Kd5"),
      s("Bd3", "De tweede loper komt ernaast. Samen vormen ze een muur.", { arrows: [["d3", "h7", "plan"]] }),
      s("Ke6"),
      s("Be4", "De lopers schuiven op en duwen de koning terug."),
      s("Ke5"),
      s("Bf3", "De lopers staan naast elkaar en zijn veilig: de koning kan ze niet slaan."),
      s("Kd6"),
      s("Kd2", "Nu komt je koning erbij. Zonder koning lukt het niet."),
      s("Ke6"),
      s("Bf4", "De lopers maken de kooi kleiner."),
      s("Kf5"),
      s("Ke3", "Koning naar voren."),
      s("Ke6"),
      s("Kd4", "Je koning duwt de zwarte koning verder terug."),
      s("Ke7"),
      s("Bg4", "De lopers nemen samen de diagonalen voor de koning af.", {
        arrows: [
          ["g4", "d7", "plan"],
          ["f4", "b8", "plan"],
        ],
      }),
      s("Ke8"),
      s("Kc5", "Je koning loopt mee."),
      s("Ke7"),
      s("Bf5", "De lopers houden de muur dicht."),
      s("Kf6"),
      s("Bg4", "Een wachtzet: de muur blijft dicht en zwart moet zelf een zet doen."),
      s("Kg6"),
      s("Kd6", "Je koning nadert de zwarte koning."),
      s("Kf6"),
      s("Kd7", "De zwarte koning wordt naar de hoek h8 gedreven."),
      s("Kf7"),
      s("Bf5", "De lopers schuiven mee."),
      s("Kf6"),
      s("Bc2", "Een stille zet: de loper blijft op dezelfde diagonaal en wacht."),
      s("Kg7"),
      s("Ke7", "Je koning staat nu vlak bij de hoek en neemt de koning de laatste uitwegen af."),
      s("Kg8"),
      s("Bh6", "De loper sluit g7 af. De koning zit vast tussen g8 en h8.", { squares: ["g8", "h8"] }),
      s("Kh8"),
      s("Kf6", "Je koning komt naar f6 en dekt g7."),
      s("Kg8"),
      s("Kg6", "Laatste stap van de koning: h7 en f7 worden gedekt."),
      s("Kh8"),
      s("Bg7+", "Schaak: de koning moet terug naar g8."),
      s("Kg8"),
      s("Bb3#", "Mat: de andere loper geeft schaak over de diagonaal b3–g8.", { arrows: [["b3", "g8", "dreiging"]] }),
    ],
    remember: [
      "Houd de lopers naast elkaar: samen vormen ze een muur.",
      "Mat kan alleen in een hoek; drijf de koning daarheen.",
      "Je koning moet meelopen en de laatste velden dekken.",
      "Doe een wachtzet met een loper als je even geen dwingende zet hebt, en let op pat.",
    ],
    practice: { position: "mat-twee-lopers" },
  },
  {
    id: "philidor",
    section: "eindspel",
    title: "Philidor: remise houden",
    core: "De belangrijkste verdediging in het toreneindspel met een pion minder. Je koning staat vóór de pion en je toren houdt de zesde rij dicht; loopt de pion door, dan geef je schaak van achteren.",
    goal: "Remise houden tegen toren en pion door de vijandelijke koning buiten de zesde rij te houden.",
    fen: "4k3/R7/1r6/4PK2/8/8/8/8 b - - 0 1",
    side: "b",
    start: {
      text: "Je koning staat vóór de pion. Je toren op de zesde rij houdt de witte koning tegen: die kan niet naar e6, d6 of f6.",
      arrows: [["b6", "h6", "plan"]],
      squares: ["e8"],
    },
    steps: [
      s("Rc6", "Wachten op de zesde rij. Blijf daar tot de pion zelf naar e6 gaat.", {
        arrows: [["c6", "h6", "plan"]],
      }),
      s("e6", "Wit duwt de pion. Nu kan de witte koning niet meer schuilen op e6."),
      s("Rc1", "Het moment om de rij te verlaten: de toren gaat naar de eerste rij om van achteren schaak te geven.", {
        arrows: [["c1", "c8", "idee"]],
      }),
      s("Kf6"),
      s("Rf1+", "Schaak van achteren. De pion op e6 beschermt de witte koning niet tegen schaakjes van onderen.", {
        arrows: [["f1", "f6", "dreiging"]],
      }),
      s("Ke5"),
      s("Re1+", "Blijf schaak geven. De koning vindt nergens een schuilplaats."),
      s("Kd6"),
      s("Rd1+", "Weer schaak; de koning kan niet naderen zonder de pion in de steek te laten."),
      s("Ke5"),
      s("Re1+", "Zo gaat het door: wit komt niet verder. Remise.", { arrows: [["e1", "e5", "dreiging"]] }),
    ],
    remember: [
      "Koning vóór de pion, toren op de zesde rij.",
      "Wacht met de toren tot de pion naar de zesde rij loopt.",
      "Dan direct de toren naar de eerste rij en schaak van achteren geven.",
    ],
    practice: { position: "philidor" },
  },
  {
    id: "oppositie-verdedigen",
    section: "eindspel",
    title: "Oppositie: koning voor de pion",
    core: "Tegen koning en pion houd je remise als je koning vóór de pion blijft. Je zet je koning steeds recht tegenover de witte koning (oppositie), zodat die niet voorbij kan.",
    goal: "Met je koning vóór de pion blijven en op het eind pat of een remiseslot bereiken.",
    fen: "8/8/8/4k3/8/8/4P3/4K3 b - - 0 1",
    side: "b",
    start: {
      text: "Je koning staat al vóór de pion. Blijf in het pad van de pion en kies steeds het veld recht tegenover de witte koning.",
      arrows: [["e2", "e8", "dreiging"]],
      squares: ["e5"],
    },
    steps: [
      s("Ke4", "Je koning komt naar voren en houdt de witte koning ver van de pion."),
      s("Kf2"),
      s("Kf4", "Oppositie: de koningen staan recht tegenover elkaar met één veld ertussen. Wit kan niet naar voren.", {
        squares: ["f4", "f2"],
      }),
      s("e3+", "Wit duwt de pion met schaak."),
      s("Ke4", "Terug vóór de pion."),
      s("Ke2"),
      s("Ke5", "Je wijkt recht naar achteren; niet opzij, dan loopt de witte koning naar voren."),
      s("Kd3"),
      s("Kd5", "Weer oppositie."),
      s("e4+"),
      s("Ke5", "Terug vóór de pion."),
      s("Ke3"),
      s("Ke6", "Recht naar achteren, zodat je oppositie kunt nemen als de witte koning naar voren komt."),
      s("Kf4"),
      s("Kf6", "Oppositie."),
      s("e5+"),
      s("Ke6", "Vóór de pion."),
      s("Ke4"),
      s("Ke7", "Recht naar achteren."),
      s("Kf5"),
      s("Kf7", "Oppositie."),
      s("e6+"),
      s("Ke7", "Vóór de pion."),
      s("Ke5"),
      s("Ke8", "Naar de achterste rij, recht voor de pion. Dit is het belangrijkste veld."),
      s("Kf6"),
      s("Kf8", "Oppositie op de achterste rij."),
      s("e7+"),
      s("Ke8", "De koning blijft vóór de pion."),
      s("Ke6", "Zwart heeft geen zet meer en staat niet schaak: pat, dus remise.", { squares: ["e8"] }),
    ],
    remember: [
      "Blijf met je koning vóór de pion.",
      "Neem oppositie: je koning recht tegenover de andere koning, één veld ertussen.",
      "Moet je terug, ga dan recht naar achteren, niet opzij.",
      "Op de achterste rij: blijf op het veld vóór de pion, dan wordt het pat.",
    ],
    practice: { position: "oppositie-verdedigen" },
  },
  {
    id: "pin",
    section: "tactiek",
    title: "Penning",
    core: "Bij een penning staat een stuk vast omdat er een waardevoller stuk achter staat. Staat de koning erachter, dan mag het stuk helemaal niet weg (absolute penning).",
    goal: "Een vastgepend stuk nog een keer aanvallen, het liefst met een pion, zodat het verloren gaat.",
    fen: "4k3/pp3ppp/2n5/1B6/3P4/8/PPP2PPP/4K3 w - - 0 1",
    side: "w",
    start: {
      text: "Je loper op b5 pent het paard op c6 tegen de koning op e8. Het paard mag niet weg, want dan staat de koning schaak.",
      arrows: [["b5", "e8", "dreiging"]],
      squares: ["c6"],
    },
    steps: [
      s("d5", "Val het vastgepende stuk aan met iets goedkoops: een pion. Het paard kan niet vluchten.", {
        arrows: [["d5", "c6", "dreiging"]],
      }),
      s("Kd8", "Zwart haalt de koning weg, maar het paard staat nog steeds aangevallen."),
      s("dxc6", "Je wint het paard voor een pion."),
      s("bxc6"),
    ],
    remember: [
      "Zoek stukken die op één lijn staan met de koning of de dame erachter.",
      "Een vastgepend stuk kan niet weglopen: val het nog een keer aan.",
      "Een pion is de beste aanvaller: die is minder waard dan wat hij aanvalt.",
    ],
    practice: { theme: "pin" },
  },
  {
    id: "skewer",
    section: "tactiek",
    title: "Spies",
    core: "Een spies is een omgekeerde penning: je valt een waardevol stuk aan, en als dat wegloopt, sla je het stuk dat erachter stond.",
    goal: "Het voorste stuk (vaak de koning) laten wijken om het stuk erachter te winnen.",
    fen: "4q3/8/4k3/8/8/8/5PPP/R5K1 w - - 0 1",
    side: "w",
    start: {
      text: "De zwarte koning op e6 en de dame op e8 staan op dezelfde lijn. Wie die lijn met schaak raakt, raakt ook de dame.",
      squares: ["e6", "e8"],
    },
    steps: [
      s("Re1+", "Schaak over de e-lijn. De koning moet opzij, en dan ligt de dame open.", {
        arrows: [
          ["e1", "e6", "dreiging"],
          ["e6", "e8", "dreiging"],
        ],
      }),
      s("Kd7"),
      s("Rxe8", "Je slaat de dame. Zwart slaat terug, maar je hebt een dame voor een toren gewonnen."),
      s("Kxe8"),
    ],
    remember: [
      "Let op twee vijandelijke stukken op één lijn of diagonaal, met het waardevolste vooraan.",
      "Schaak is de sterkste spies: de koning moet altijd wijken.",
      "Lopers, torens en de dame kunnen spiezen; het paard niet.",
    ],
    practice: { theme: "skewer" },
  },
  {
    id: "discoveredAttack",
    section: "tactiek",
    title: "Aftrekaanval",
    core: "Bij een aftrekaanval zet je een stuk opzij, waardoor een ander stuk erachter ineens aanvalt. Zo val je twee dingen tegelijk aan.",
    goal: "Met één zet twee aanvallen maken: één van het stuk dat wegspringt en één van het stuk dat vrijkomt.",
    fen: "4k3/p4ppp/8/q3N3/8/8/PP2RPPP/6K1 w - - 0 1",
    side: "w",
    start: {
      text: "Je toren op e2 kijkt naar de zwarte koning, maar je eigen paard op e5 staat ertussen. Springt het paard weg, dan staat de koning schaak.",
      arrows: [["e2", "e8", "idee"]],
      squares: ["e5", "a5"],
    },
    steps: [
      s("Nc6+", "Het paard springt weg: de toren geeft schaak, en het paard valt tegelijk de dame aan.", {
        arrows: [
          ["e2", "e8", "dreiging"],
          ["c6", "a5", "dreiging"],
        ],
      }),
      s("Kd7", "Zwart moet eerst het schaak oplossen en kan de dame niet redden."),
      s("Nxa5", "Je wint de dame."),
    ],
    remember: [
      "Zoek een eigen stuk dat de lijn van je toren, loper of dame blokkeert.",
      "Een aftrekschaak is het sterkst: het wegspringende stuk mag dan alles aanvallen.",
      "Kijk ook of de tegenstander zo'n aftrekaanval tegen jou heeft.",
    ],
    practice: { theme: "discoveredAttack" },
  },
  {
    id: "hangingPiece",
    section: "tactiek",
    title: "Onbeschermd stuk",
    core: "Een stuk dat vaker wordt aangevallen dan verdedigd, kun je winnen. Tel de aanvallers en verdedigers, en sla eerst met je goedkoopste stuk.",
    goal: "Materiaal winnen door aanvallers en verdedigers te tellen en in de goede volgorde te slaan.",
    fen: "3r2k1/5ppp/8/8/3n4/8/3R1PPP/3Q2K1 w - - 0 1",
    side: "w",
    start: {
      text: "Het paard op d4 wordt verdedigd door de toren op d8. Jij valt het aan met de toren op d2 en, daarachter, met de dame. Twee aanvallers tegen één verdediger.",
      arrows: [
        ["d2", "d4", "dreiging"],
        ["d8", "d4", "plan"],
      ],
      squares: ["d4"],
    },
    steps: [
      s(
        "Rxd4",
        "Sla eerst met de toren, je goedkoopste aanvaller. Slaat zwart terug, dan ruil je alleen toren tegen toren.",
        {
          arrows: [["d1", "d4", "plan"]],
        },
      ),
      s("Rxd4", "Zwart slaat terug."),
      s("Qxd4", "De dame slaat als laatste. Je hebt een paard gewonnen."),
    ],
    remember: [
      "Tel bij elk stuk: hoeveel aanvallers, hoeveel verdedigers?",
      "Sla eerst met je goedkoopste stuk, de dame als laatste.",
      "Kijk ook naar stukken die achter elkaar staan, zoals toren en dame op één lijn.",
    ],
    practice: { theme: "hangingPiece" },
  },
  {
    id: "mateIn1",
    section: "tactiek",
    title: "Mat in 1",
    core: "Een mat in één zet vind je door naar de vluchtvelden van de koning te kijken. Welke velden zijn nog vrij, en welke zet sluit ze allemaal af met schaak?",
    goal: "Schaak geven op een veld dat gedekt is, terwijl de koning geen vluchtveld meer heeft.",
    fen: "5rk1/5pp1/8/7Q/8/3B4/5PPP/6K1 w - - 0 1",
    side: "w",
    start: {
      text: "De zwarte koning op g8 zit vast achter zijn pionnen en zijn toren. Het veld h7 is open, en zowel je dame als je loper kijken ernaar.",
      arrows: [
        ["h5", "h7", "idee"],
        ["d3", "h7", "idee"],
      ],
      squares: ["h7"],
    },
    steps: [
      s(
        "Qh7#",
        "Mat: de dame geeft schaak op h7 en wordt gedekt door de loper. f8, f7 en g7 zijn bezet door eigen stukken en h8 bewaakt de dame.",
        {
          squares: ["h7", "g8"],
        },
      ),
    ],
    remember: [
      "Kijk eerst naar de vluchtvelden van de koning.",
      "Een schaakzet geeft alleen mat als het stuk niet geslagen kan worden: zorg dat het gedekt is.",
      "Eigen stukken van de tegenstander rond de koning nemen hem vaak de laatste vluchtvelden af.",
    ],
    practice: { theme: "mateIn1" },
  },
  {
    id: "mateIn2",
    section: "tactiek",
    title: "Mat in 2",
    core: "Bij mat in twee zetten dwing je de tegenstander met de eerste zet, vaak een offer met schaak, zodat de tweede zet mat is.",
    goal: "Een dwingende eerste zet vinden die het matbeeld voor de tweede zet klaarzet.",
    fen: "r6k/6pp/4Q3/4N3/2B5/8/5PPP/6K1 w - - 0 1",
    side: "w",
    start: {
      text: "De zwarte koning op h8 zit bijna vast: g7 en h7 zijn eigen pionnen en je dame bewaakt g8. Staat er op g8 een zwart stuk, dan is een paardschaak op f7 mat.",
      squares: ["g8"],
      arrows: [["e5", "f7", "idee"]],
    },
    steps: [
      s("Qg8+", "Een dameoffer met schaak. De loper dekt g8, dus de koning kan niet slaan; alleen de toren kan het.", {
        arrows: [["c4", "g8", "plan"]],
      }),
      s("Rxg8", "Zwart moet slaan. Nu staat de eigen toren op het laatste vluchtveld."),
      s("Nf7#", "Stikmat: het paard geeft schaak en de koning is ingesloten door zijn eigen stukken.", {
        squares: ["h8"],
        arrows: [["f7", "h8", "dreiging"]],
      }),
    ],
    remember: [
      "Bekijk eerst welke zetten schaak geven, ook offers.",
      "Vraag je af: wat moet de tegenstander na mijn eerste zet doen?",
      "Stikmat: een koning die ingesloten is door eigen stukken, gaat mat door een paard.",
    ],
    practice: { theme: "mateIn2" },
  },
  {
    id: "backRankMate",
    section: "tactiek",
    title: "Mat op de achterste rij",
    core: "Een koning achter zijn eigen pionnen heeft geen vluchtveld. Een toren of dame die de achterste rij bereikt, geeft dan mat.",
    goal: "Met toren of dame de achterste rij binnenvallen terwijl niets dat kan tegenhouden.",
    fen: "6k1/5ppp/8/q7/8/8/5PPP/4R1K1 w - - 0 1",
    side: "w",
    start: {
      text: "De zwarte koning op g8 zit achter de pionnen f7, g7 en h7. Niemand verdedigt de achterste rij.",
      squares: ["f7", "g7", "h7"],
      arrows: [["e1", "e8", "idee"]],
    },
    steps: [
      s("Re8#", "Mat: de toren geeft schaak over de achterste rij en de koning kan nergens heen.", {
        arrows: [["e8", "g8", "dreiging"]],
      }),
    ],
    remember: [
      "Let op een koning achter drie ongeschoven pionnen.",
      "Kijk of de achterste rij nog verdedigd wordt door een toren of dame.",
      "Voor jezelf: een luchtgaatje (bijvoorbeeld h3) voorkomt dit mat.",
    ],
    practice: { theme: "backRankMate" },
  },
  {
    id: "deflection",
    section: "tactiek",
    title: "Afleiding",
    core: "Bij afleiding dwing je een verdedigend stuk weg van zijn taak. Het stuk kan niet twee dingen tegelijk doen.",
    goal: "Een verdediger zo aanvallen dat hij zijn post moet verlaten, zodat de dreiging erachter slaagt.",
    fen: "1r6/1P4k1/K7/8/8/8/8/2R5 w - - 0 1",
    side: "w",
    start: {
      text: "Je pion op b7 wil promoveren, maar de zwarte toren op b8 staat ervoor. Die toren is de enige verdediger.",
      arrows: [["b7", "b8", "idee"]],
      squares: ["b8"],
    },
    steps: [
      s("Rc8", "Val de toren aan. Slaat hij, dan verlaat hij het promotieveld; blijft hij staan, dan sla je hem.", {
        arrows: [["c8", "b8", "dreiging"]],
      }),
      s("Rxc8", "Zwart slaat en is weggelokt van b8."),
      s("bxc8=Q", "De pion slaat terug en promoveert. Je staat een dame voor."),
    ],
    remember: [
      "Zoek een vijandelijk stuk met een belangrijke taak, zoals een promotieveld of matveld dekken.",
      "Val dat stuk aan of bied het iets aan, zodat het weg moet.",
      "Een offer is vaak het middel: het materiaal krijg je daarna terug.",
    ],
    practice: { theme: "deflection" },
  },
  {
    id: "attraction",
    section: "tactiek",
    title: "Lokken",
    core: "Bij lokken dwing je een vijandelijk stuk, vaak de koning, naar een slecht veld. Daar valt het daarna in een tactiek, zoals een vork.",
    goal: "Met een offer de koning naar een veld lokken waar je hem kunt vorken of mat zetten.",
    fen: "6k1/6pp/1q6/4N3/8/8/6PP/5R1K w - - 0 1",
    side: "w",
    start: {
      text: "Als de zwarte koning op f8 zou staan, zou een paard op d7 koning en dame tegelijk aanvallen. Hoe krijg je hem daar?",
      arrows: [
        ["d7", "f8", "idee"],
        ["d7", "b6", "idee"],
      ],
      squares: ["f8"],
    },
    steps: [
      s("Rf8+", "Een torenoffer met schaak. De koning moet slaan, want hij kan nergens anders heen.", {
        arrows: [["f8", "g8", "dreiging"]],
      }),
      s("Kxf8", "De koning is naar f8 gelokt."),
      s("Nd7+", "Vork: het paard geeft schaak en valt tegelijk de dame aan.", {
        arrows: [
          ["d7", "f8", "dreiging"],
          ["d7", "b6", "dreiging"],
        ],
      }),
      s("Ke7"),
      s("Nxb6", "Je wint de dame en staat een paard voor."),
    ],
    remember: [
      "Ziet je tactiek bijna werken? Vraag je af of je een stuk naar het juiste veld kunt lokken.",
      "Een offer met schaak lokt het sterkst: de tegenstander moet slaan.",
      "Lokken gaat vaak samen met een vork of een matnet.",
    ],
    practice: { theme: "attraction" },
  },
  {
    id: "trappedPiece",
    section: "tactiek",
    title: "Ingesloten stuk",
    core: "Een stuk zonder veilige velden zit ingesloten. Je hoeft het dan niet meteen te slaan: het kan niet weg, dus je haalt het rustig op.",
    goal: "De vluchtvelden van een vijandelijk stuk afsluiten en het daarna aanvallen.",
    fen: "4k3/5ppp/8/8/8/8/bPP2PPP/2K5 w - - 0 1",
    side: "w",
    start: {
      text: "De zwarte loper op a2 heeft een pion gesnoept, maar staat in de hoek. Zijn enige uitwegen zijn b1 en b3.",
      squares: ["a2", "b1", "b3"],
    },
    steps: [
      s("b3", "De pion sluit b3 af en wordt gedekt door de pion op c2. Je koning dekt b1. De loper zit vast.", {
        squares: ["a2"],
        arrows: [["c2", "b3", "plan"]],
      }),
      s("Kd7"),
      s("Kb2", "Je koning valt de loper aan. Die kan nergens heen.", { arrows: [["b2", "a2", "dreiging"]] }),
      s("Bxb3", "Zwart geeft de loper voor een pion."),
      s("cxb3", "Je wint een loper voor een pion."),
    ],
    remember: [
      "Kijk naar stukken aan de rand of in een hoek: die hebben weinig velden.",
      "Sluit eerst de vluchtvelden af, val daarna aan.",
      "Voor jezelf: let op als je een pion slaat op a2, h2, a7 of h7.",
    ],
    practice: { theme: "trappedPiece" },
  },
  {
    id: "intermezzo",
    section: "tactiek",
    title: "Tussenzet",
    core: "Een tussenzet is een dwingende zet, vaak schaak, die je doet in plaats van de zet die iedereen verwacht. Daarna is de verwachte zet ineens beter.",
    goal: "Vóór het terugslaan eerst een dwingende zet doen die de stelling in jouw voordeel verandert.",
    fen: "r3kb1r/ppp1pp1p/2n3p1/4P3/3q4/5B1P/PP3PP1/R1BQK2R w KQkq - 0 12",
    side: "w",
    lichessId: "x0Gg8",
    start: {
      text: "Zwart sloeg net met de dame op d4. Qxd4 kan niet: het paard op c6 dekt de dame. Maar wat als dat paard eerst verdwijnt?",
      arrows: [
        ["d1", "d4", "idee"],
        ["c6", "d4", "plan"],
      ],
      squares: ["c6"],
    },
    steps: [
      s("Bxc6+", "De tussenzet: je slaat de verdediger met schaak. Zwart moet eerst het schaak oplossen.", {
        arrows: [["c6", "e8", "dreiging"]],
      }),
      s("bxc6", "Zwart slaat terug. Nu staat de dame op d4 onverdedigd."),
      s("Qxd4", "Je wint de dame."),
    ],
    remember: [
      "Sla niet automatisch terug: kijk eerst of je een schaak of een andere dwingende zet hebt.",
      "Een tussenzet werkt vaak door een verdediger weg te slaan.",
      "Let er ook op bij de tegenstander: na jouw ruil kan hij een tussenzet hebben.",
    ],
    practice: { theme: "intermezzo" },
  },
  {
    id: "defensiveMove",
    section: "tactiek",
    title: "Verdedigen",
    core: "Soms is er maar één zet die de stelling redt. Bekijk eerst wat de tegenstander dreigt en zoek dan de zet die alle dreigingen tegelijk stopt.",
    goal: "De dreiging van de tegenstander herkennen en de enige zet vinden die de stelling houdt.",
    fen: "8/5p1k/1P2p2p/8/4q1p1/P7/2KQ4/8 w - - 8 56",
    side: "w",
    lichessId: "ShZ6g",
    start: {
      text: "Zwart geeft schaak met de dame op e4. Je pion op b6 is sterk, maar eerst moet het schaak opgelost worden. Welke zet doet dat het best?",
      arrows: [["e4", "c2", "dreiging"]],
      squares: ["b6"],
    },
    steps: [
      s(
        "Qd3",
        "Je dame zet zich ertussen en biedt een ruil aan. Andere zetten verliezen: dan blijft de zwarte dame aanvallen.",
        {
          arrows: [["d3", "e4", "plan"]],
        },
      ),
      s("Qxd3+", "Zwart ruilt de dames."),
      s("Kxd3", "Zonder dames is je pion op b6 niet meer tegen te houden: de zwarte koning staat te ver weg.", {
        arrows: [["b6", "b8", "plan"]],
      }),
      s("f5"),
      s("b7", "De pion loopt door en promoveert."),
    ],
    remember: [
      "Vraag je eerst af: wat dreigt de tegenstander?",
      "Een ruil kan de beste verdediging zijn als het eindspel voor jou gunstig is.",
      "Vergelijk de kandidaatzetten: vaak houdt er maar één.",
    ],
    practice: { theme: "defensiveMove" },
  },
];

/** Openingspagina's: hoofdlijn = de eerste lijn van de oefening, varianten = de benoemde varianten van de oefening. */
const OPENING_PAGES: TheoryPage[] = OPENING_THEORY.map((o) => {
  const drill = OPENINGS.find((d) => d.id === o.id)!;
  return {
    id: o.id,
    section: "opening",
    title: o.title,
    core: o.core,
    goal: o.goal,
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    side: o.side,
    start: { text: o.start },
    steps: o.steps.map(([san, why, marks]) => ({ san, why, ...marks })),
    remember: o.remember,
    practice: { opening: o.id },
    variations: drill.variations.map((v) => ({ name: v.name, moves: v.moves, idea: o.ideas[v.name] ?? "" })),
  };
});

/** Aanvalsplannen: de hele aanval als modellijn, van de opening tot de aanvalsopstelling. */
const ATTACK_PAGES: TheoryPage[] = [
  {
    id: "pillsbury",
    section: "aanval",
    title: "Pillsbury-aanval",
    core: "In het geweigerde Damegambiet zet wit een paard op e5, gesteund door f4. Loper en dame richten zich samen op h7. Slaat zwart op e5, dan slaat f4 terug en gaat de f-lijn open.",
    goal: "Een aanvalsopstelling bouwen tegen de zwarte koning: Bd3, rokeren, Ne5, f4, en de dame via f3 naar h3.",
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    side: "w",
    start: { text: "De aanval begint in de opening: eerst de theorie van het geweigerde Damegambiet, dan het plan." },
    steps: [
      s("d4", "Wit bezet het centrum."),
      s("d5"),
      s("c4", "Het Damegambiet: wit valt d5 aan."),
      s("e6", "Zwart weigert en dekt d5."),
      s("Nc3", "Valt d5 nog een keer aan."),
      s("Nf6"),
      s("Bg5", "Pent het paard dat d5 verdedigt."),
      s("Be7"),
      s("e3", "Opent de loper op f1."),
      s("O-O"),
      s("Nf3", "Ontwikkelt; dit paard gaat straks naar e5."),
      s("Nbd7"),
      s("Rc1", "De toren alvast naar de c-lijn."),
      s("b6", "Zwart wil de loper op b7."),
      s("cxd5", "Wit ruilt op d5: de structuur ligt vast en e5 wordt een sterk veld."),
      s("exd5"),
      s("Bd3", "Stap 1: de loper richt zich op h7.", { arrows: [["d3", "h7", "plan"]] }),
      s("Bb7"),
      s("O-O", "Stap 2: rokeren. De toren staat nu achter de f-pion."),
      s("c5", "Zwart zoekt tegenspel in het centrum."),
      s("Ne5", "Stap 3: het paard op e5, de spil van de aanval.", { squares: ["e5"] }),
      s("c4", "Zwart valt de loper aan."),
      s("Bb1", "De loper wijkt, maar blijft op de diagonaal naar h7.", { arrows: [["b1", "h7", "plan"]] }),
      s("a6"),
      s("f4", "Stap 4: f4 steunt het paard. Slaat zwart op e5, dan gaat de f-lijn open.", {
        arrows: [["f4", "e5", "plan"]],
      }),
      s("b5", "Zwart valt aan op de damevleugel."),
      s("Qf3", "Stap 5: de dame naar de koningsvleugel.", { arrows: [["f3", "h3", "idee"]] }),
      s("Re8"),
      s("Qh3", "Stap 6: dame en loper vallen samen h7 aan.", {
        arrows: [
          ["h3", "h7", "dreiging"],
          ["b1", "h7", "dreiging"],
        ],
      }),
      s("Nf8", "Zwart moet h7 verdedigen. De opstelling staat; nu zoekt wit de doorbraak."),
    ],
    remember: [
      "Eerst de structuur: na cxd5 exd5 wordt e5 een sterk veld.",
      "Paard op e5, gesteund door f4; loper en dame samen tegen h7.",
      "Houd de loper op de diagonaal b1–h7, ook als hij verjaagd wordt.",
      "Controleer bij elke stap of hij nu kan: een goed plan op het verkeerde moment kost materiaal.",
    ],
    practice: { lesson: "pillsbury" },
  },
];

export const THEORY: TheoryPage[] = [...OTHER, ...OPENING_PAGES, ...ATTACK_PAGES];

export function theoryPage(id: string): TheoryPage | undefined {
  return THEORY.find((t) => t.id === id);
}

/** Id van de theoriepagina bij een oefening of puzzelthema, als die er is. */
export function theoryFor(practice: Practice): string | undefined {
  const key = (p: Practice) =>
    "position" in p
      ? `p:${p.position}`
      : "theme" in p
        ? `t:${p.theme}`
        : "opening" in p
          ? `o:${p.opening}`
          : `l:${p.lesson}`;
  return THEORY.find((t) => key(t.practice) === key(practice))?.id;
}
