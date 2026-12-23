/**
 * The check before a first-person account is published. It informs; it
 * never blocks. It looks for what most often turns a true account into a
 * legal problem for its writer:
 *
 *   people        private persons named (and whether the text accuses them);
 *   venues        bars, shops and other businesses named;
 *   proceedings   a case, complaint or trial that is still going on;
 *   ownOffences   the writer describing something they may be charged with;
 *   medical       health details (the writer's or someone else's);
 *   immigration   residence, asylum or visa details.
 *
 * Rules first, so the check works with no model at all: word lists in
 * English, German, French and Russian, and a pattern for names. A model, when
 * one answers, may add names the rules missed (`mergeModelFindings`); a name
 * it gives that is not in the text, or that is not plausibly a person's (a
 * law, an institution, a single letter), is dropped, so it can add, never
 * invent.
 */
import type { Block, FirstPersonAccount } from './account';

export type Segment = { block: Block | 'title'; text: string };

export interface Finding {
  /** What was found, as written (a name, or the words that matched). */
  term: string;
  block: Block | 'title';
  /** The sentence it is in, shortened. */
  excerpt: string;
}

export interface PersonFinding extends Finding {
  /** The text says this person did something wrong. */
  accused: boolean;
}

export interface CheckResult {
  people: PersonFinding[];
  venues: Finding[];
  proceedings: Finding[];
  ownOffences: Finding[];
  medical: Finding[];
  immigration: Finding[];
  /** `rules` alone, or rules with a model's names added. */
  by: 'rules' | 'rules+model';
}

export const CHECK_CATEGORIES = [
  'people',
  'venues',
  'proceedings',
  'ownOffences',
  'medical',
  'immigration',
] as const;

export const checkCount = (result: CheckResult) =>
  CHECK_CATEGORIES.reduce((sum, category) => sum + result[category].length, 0);

// ---------------------------------------------------------------- helpers

const NOT_LETTER_BEFORE = '(?<![\\p{L}\\p{N}])';
const NOT_LETTER_AFTER = '(?![\\p{L}\\p{N}])';
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Sentences, each with where it starts; a line break ends one too. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const shorten = (sentence: string) =>
  sentence.length > 220 ? sentence.slice(0, 217).trimEnd() + '…' : sentence;

/** Words that start a stem: matched at a word start, any ending allowed. */
function stems(list: string[]): RegExp {
  return new RegExp(NOT_LETTER_BEFORE + '(?:' + list.join('|') + ')\\p{L}*', 'giu');
}

/** Whole phrases (regular-expression sources), matched case-insensitively. */
function phrases(list: string[]): RegExp {
  return new RegExp(NOT_LETTER_BEFORE + '(?:' + list.join('|') + ')' + NOT_LETTER_AFTER, 'giu');
}

// ------------------------------------------------------------- word lists

const PROCEEDINGS = phrases([
  // en
  'ongoing (?:case|investigation|proceedings?)',
  'the case is (?:still )?(?:ongoing|pending|open)',
  'pending (?:case|trial|charges?)',
  '(?:court|legal|criminal|disciplinary) (?:case|proceedings?)',
  'proceedings',
  'trial',
  'hearing',
  'lawsuit',
  '(?:criminal )?complaint',
  'filed a (?:complaint|report)',
  'appeal(?:ed)?',
  'prosecutors?',
  'in court',
  // de
  '(?:laufende[sn]?|hängige[sn]?) (?:Verfahren|Ermittlungen?)',
  '(?:Straf|Gerichts|Ermittlungs|Disziplinar)?verfahren',
  'Strafanzeige',
  'Anzeige (?:erstattet|eingereicht|gemacht)',
  'Einsprache',
  'Rekurs',
  'Beschwerde',
  'Staatsanwaltschaft',
  'Staatsanwalt(?:in)?',
  'vor Gericht',
  '(?:Bezirks|Ober|Straf|Amts|Land)gericht',
  'Gerichtsverhandlung',
  'Prozess',
  // fr
  'procédure(?: en cours)?',
  'procès',
  'tribunal',
  'audience (?:au|du) tribunal',
  'plainte',
  'enquête en cours',
  'procureur',
  'recours',
  // ru
  'уголовное дело',
  'возбудили дело',
  'дело против',
  'судебн\\p{L}*',
  'в суде',
  'суд',
  'разбирательств\\p{L}*',
  'следстви\\p{L}*',
  'прокуратур\\p{L}*',
  'жалоб\\p{L}*',
]);

/**
 * Substances whose possession, purchase or sale can itself be an offence:
 * the words a writer uses for them, in four languages.
 */
const SUBSTANCES = [
  'cannabis',
  'weed',
  'marijuana',
  'marihuana',
  'hash(?:ish)?',
  'Gras',
  'Haschisch',
  'LSD',
  'acid',
  'coke',
  'cocaine',
  'Kokain',
  'cocaïne',
  'crack',
  'ecstasy',
  'MDMA',
  'molly',
  'psilocybin',
  'psilocybine',
  'Psilocybin',
  '(?:magic )?mushrooms',
  'Pilze',
  'champignons hallucinogènes',
  '2C-B',
  'heroin',
  'Heroin',
  'héroïne',
  'amphetamines?',
  'Amphetamin\\p{L}*',
  'speed',
  'ketamine?',
  'drugs',
  'Drogen',
  'Betäubungsmittel\\p{L}*',
  'stupéfiants?',
  'drogues?',
  'shit',
  // ru (endings vary by case)
  'наркотик\\p{L}*',
  'каннабис\\p{L}*',
  'марихуан\\p{L}*',
  'гашиш\\p{L}*',
  'травк\\p{L}*',
  'ЛСД',
  'кокаин\\p{L}*',
  'экстази',
  'МДМА',
  'псилоцибин\\p{L}*',
  'гриб\\p{L}*',
  'героин\\p{L}*',
  'амфетамин\\p{L}*',
].join('|');

/** Up to five words between the verb and the substance ("a small amount of"; "d'"). */
const FEW_WORDS = "(?:[^\\s.!?]+\\s+|\\p{L}['’]){0,5}";
const SUBSTANCE = '(?:' + SUBSTANCES + ')';

/**
 * The writer saying they had, carried, took, bought or sold a substance, and
 * the writer admitting something outright. Possession alone can be an
 * offence, and an admission in a published text can be used against them.
 */
const ADMISSIONS = [
  // en: "I admit I had a small amount of cannabis on me."
  'I (?:\\p{L}+ ){0,2}(?:had|have|carried|carry|was carrying|took|take|used|use|bought|buy|sold|sell|possessed|smoked|did|was holding|kept)\\s+' +
    FEW_WORDS +
    SUBSTANCE,
  'I (?:admit|admitted|confess|confessed|have to admit|must admit)',
  // de: "Ich hatte etwas Cannabis dabei."
  'ich (?:\\p{L}+ ){0,2}(?:hatte|habe|trug|nahm|konsumierte|kaufte|verkaufte|besass|besaß|rauchte|führte)\\s+' +
    FEW_WORDS +
    SUBSTANCE,
  '(?:hatte|habe|trug|nahm|konsumierte|kaufte|verkaufte|besass|besaß|rauchte) ich\\s+' +
    FEW_WORDS +
    SUBSTANCE,
  'ich (?:gebe zu|gestehe|habe zugegeben|habe gestanden)',
  // fr: "J'avais un peu de cannabis sur moi."
  "(?:je |j['’])(?:\\p{L}+ ){0,2}(?:avais|ai|portais|transportais|prenais|consommais|achetais|vendais|possédais|fumais|détenais)\\s+" +
    FEW_WORDS +
    SUBSTANCE,
  "(?:j['’]avoue|j['’]admets|je reconnais|j['’]ai avoué|j['’]ai reconnu)",
  // ru: "Я признаю, у меня с собой была марихуана."
  'я (?:\\p{L}+ ){0,2}(?:имел|имела|носил|носила|нёс|несла|взял|взяла|принимал|принимала|принял|приняла|употреблял|употребляла|купил|купила|покупал|покупала|продал|продала|продавал|продавала|курил|курила|хранил|хранила)\\s+' +
    FEW_WORDS +
    SUBSTANCE,
  '(?:у меня|при мне) (?:\\p{L}+ ){0,2}(?:был|была|было|были|нашли)\\s+' + FEW_WORDS + SUBSTANCE,
  'я (?:признаю|признаюсь|признался|призналась|сознаюсь)',
];

const OWN_OFFENCES = phrases([
  // en
  'I (?:was|got|had been|have been) (?:\\p{L}+ ){0,2}(?:arrested|detained|charged|fined|convicted|cautioned|booked)',
  'I (?:had )?(?:hit|punched|kicked|pushed|shoved|insulted|stole|threatened|resisted|damaged)',
  'I refused to',
  'I (?:was|had been) (?:drunk|intoxicated|high)',
  'I had (?:been )?drinking',
  '(?:charges?|complaint|fine|case) against me',
  'my (?:arrest|fine|conviction|criminal record|charges?)',
  // de
  'ich (?:wurde|bin|war) (?:\\p{L}+ ){0,3}(?:festgenommen|verhaftet|angezeigt|verurteilt|gebüsst|gebüßt|verzeigt)',
  'ich (?:war|bin) (?:\\p{L}+ ){0,2}(?:betrunken|alkoholisiert|bekifft)',
  'ich habe (?:\\p{L}+ ){0,4}(?:geschlagen|geschubst|gestossen|gestoßen|beleidigt|gestohlen|bedroht|getreten|beschädigt)',
  '(?:Anzeige|Strafbefehl|Busse|Buße|Verfahren|Verzeigung) gegen mich',
  'meine (?:Festnahme|Verhaftung|Busse|Buße|Vorstrafe|Verurteilung)',
  'mein Strafbefehl',
  // fr
  "j['’]ai été (?:\\p{L}+ ){0,2}(?:arrêté|interpellé|condamné|verbalisé|placé en garde à vue)e?",
  'je (?:suis|étais) (?:ivre|soûle?|saoule?)',
  "j['’]ai (?:frappé|poussé|insulté|volé|menacé|résisté)",
  '(?:plainte|amende|procédure) contre moi',
  'ma garde à vue',
  // ru
  'меня (?:задержали|арестовали|оштрафовали|осудили|обвинили)',
  'я (?:был|была) (?:пьян|пьяна|пьяный|пьяная)',
  'я (?:ударил|ударила|толкнул|толкнула|украл|украла|оскорбил|оскорбила)',
  '(?:дело|протокол|штраф|заявление) (?:против|на) меня',
  ...ADMISSIONS,
]);

const MEDICAL = stems([
  // en
  'hospital',
  'emergency room',
  'A&E',
  'ambulance',
  'doctor',
  'injur',
  'diagnos',
  'concussion',
  'fracture',
  'bruis',
  'x-ray',
  'medication',
  'therap',
  'psychiatr',
  'mental health',
  'panic attack',
  // de
  'Spital',
  'Krankenhaus',
  'Klinik',
  'Notaufnahme',
  'Notfallstation',
  'Rettungswagen',
  'Krankenwagen',
  'Ambulanz',
  'Arzt',
  'Ärzt',
  'verletz',
  'Gehirnerschütterung',
  'Prellung',
  'Röntgen',
  'Medikament',
  'Psychiat',
  // fr
  'hôpital',
  'urgences',
  'médecin',
  'blessé',
  'blessure',
  'diagnostic',
  'commotion',
  'médicament',
  'thérapie',
  // ru
  'больниц',
  'скорая',
  'скорой',
  'врач',
  'травм',
  'диагноз',
  'сотрясени',
  'перелом',
  'лекарств',
  'психиатр',
]);

const IMMIGRATION = stems([
  // en
  'residence permit',
  'work permit',
  '[BCFL] permit(?![\\p{L}])',
  'visa(?!ge)',
  'asylum',
  'refugee',
  'deport',
  'immigration status',
  'undocumented',
  // de
  'Aufenthaltsbewilligung',
  'Aufenthaltserlaubnis',
  'Aufenthaltstitel',
  'Aufenthaltsstatus',
  'Niederlassungsbewilligung',
  'Ausweis [BCFL](?![\\p{L}])',
  '[BCFL]-Bewilligung',
  'Asyl',
  'Flüchtling',
  'Ausschaffung',
  'Abschiebung',
  'Ausweisung',
  'Visum',
  'Migrationsamt',
  // fr
  'permis de séjour',
  'titre de séjour',
  'permis [BCFL](?![\\p{L}])',
  'asile',
  'réfugié',
  'expulsion',
  'renvoi',
  'statut migratoire',
  // ru
  'вид на жительство',
  'ВНЖ',
  'разрешени\\p{L}* на работу',
  'виз[аыу]',
  'убежищ',
  'беженц',
  'депортац',
  'высыл',
  'миграцион',
]);

const ACCUSATION = stems([
  // en
  'accus',
  'suspect',
  'charged',
  'attack',
  'assault',
  'hit',
  'punch',
  'kick',
  'push',
  'shov',
  'stole',
  'steal',
  'threat',
  'lied',
  'beat',
  'grabb',
  'harass',
  'insult',
  'spiked',
  'drugged',
  // de
  'beschuldig',
  'verdächtig',
  'angezeigt',
  'angegriffen',
  'griff',
  'schlug',
  'geschlagen',
  'trat',
  'getreten',
  'stiess',
  'stieß',
  'gestossen',
  'gestoßen',
  'geschubst',
  'stahl',
  'gestohlen',
  'bedroh',
  'belästig',
  'beleidig',
  'gelogen',
  'log mich',
  // fr
  'accusé',
  'soupçonn',
  'agress',
  'frapp',
  'pouss',
  'volé',
  'menac',
  'harcel',
  'insult',
  'menti',
  // ru
  'обвин',
  'подозрева',
  'напал',
  'удари',
  'избил',
  'толкн',
  'украл',
  'угрож',
  'оскорб',
  'солгал',
]);

/** Business words that come before or after a venue's name. */
const VENUE_WORDS = [
  'Bar',
  'Café',
  'Cafe',
  'Restaurant',
  'Club',
  'Hotel',
  'Pub',
  'Kiosk',
  'Bistro',
  'Brasserie',
  'Kneipe',
  'Gasthof',
  'Gasthaus',
  'Beiz',
  'Disco',
  'Diskothek',
  'Lounge',
  'Pizzeria',
  'Imbiss',
  'Bäckerei',
  'Boulangerie',
  'Bakery',
  'Shop',
  'Store',
  'Laden',
  'Garage',
  'Hostel',
  'Casino',
  'Kino',
  'Cinema',
  'Cinéma',
  'Theater',
  'Théâtre',
  'Supermarket',
  'Supermarkt',
];
const VENUE_SUFFIXES = ['AG', 'GmbH', 'SA', 'Sàrl', 'Ltd', 'Inc', 'LLC', 'KG', 'SARL', 'GmbH & Co'];
const RU_VENUE_WORDS = [
  'бар',
  'кафе',
  'ресторан',
  'клуб',
  'отель',
  'гостиниц\\p{L}*',
  'магазин',
  'кинотеатр',
];

const NAME_WORD = "\\p{Lu}[\\p{Ll}'’\\-]*\\p{Ll}";
const NAME_WORD_ANY = "\\p{Lu}[\\p{L}'’&\\-]*";

const caseless = (word: string) =>
  word[0] && word[0].toLowerCase() !== word[0].toUpperCase()
    ? `[${word[0].toUpperCase()}${word[0].toLowerCase()}]${escape(word.slice(1))}`
    : escape(word);

/** "Bar Lindenhof", "Café Odeon"; lowercase "the bar «Lindenhof»" only with quotes. */
const VENUE_BEFORE = new RegExp(
  NOT_LETTER_BEFORE +
    '(?:(?:' +
    VENUE_WORDS.map(escape).join('|') +
    ')\\s+' +
    NAME_WORD_ANY +
    '(?:\\s+' +
    NAME_WORD_ANY +
    ')?|(?:' +
    VENUE_WORDS.map(caseless).join('|') +
    ')\\s+[«"“„]' +
    NAME_WORD_ANY +
    '(?:\\s+' +
    NAME_WORD_ANY +
    ')?[»"”“])',
  'gu',
);
const VENUE_AFTER = new RegExp(
  NOT_LETTER_BEFORE +
    NAME_WORD_ANY +
    '(?:\\s+' +
    NAME_WORD_ANY +
    ')*\\s+(?:' +
    [...VENUE_SUFFIXES.map(escape), ...VENUE_WORDS.map(escape)].join('|') +
    ')' +
    NOT_LETTER_AFTER,
  'gu',
);
const VENUE_RU = new RegExp(
  NOT_LETTER_BEFORE +
    '(?:' +
    RU_VENUE_WORDS.join('|') +
    ')\\s+[«"“„]' +
    NAME_WORD_ANY +
    '(?:\\s+' +
    NAME_WORD_ANY +
    ')?[»"”“]',
  'giu',
);

/** Titles that make the next capitalised word a person. */
const TITLES = [
  'Mr\\.?',
  'Mrs\\.?',
  'Ms\\.?',
  'Dr\\.?',
  'Officer',
  'Sergeant',
  'Herr',
  'Herrn',
  'Frau',
  'Polizist(?:in)?',
  'Wachtmeister(?:in)?',
  'Monsieur',
  'Madame',
  'Mme\\.?',
  'Mlle\\.?',
  'M\\.',
  'господин',
  'госпожа',
];
const TITLED = new RegExp(
  NOT_LETTER_BEFORE +
    '(?:' +
    TITLES.join('|') +
    ')\\s+(' +
    NAME_WORD +
    ')(?:\\s+(' +
    NAME_WORD +
    '))?',
  'gu',
);

/** Two or three capitalised words in a row (an optional von/van/de/le between). */
const NAME_RUN = new RegExp(
  NOT_LETTER_BEFORE +
    NAME_WORD +
    '(?:\\s+(?:von|van|de|der|den|di|da|du|le|la|al|ben|bin)\\s+' +
    NAME_WORD +
    '|\\s+' +
    NAME_WORD +
    '){1,2}' +
    NOT_LETTER_AFTER,
  'gu',
);

/**
 * Capitalised words that are not names: sentence openers, days and months,
 * institutions, places and German nouns that often stand next to a name.
 */
const NOT_NAMES = new Set(
  `
the a an and but then when after before during at in on of to for with by from as
i he she we they it my his her our their this that there here yesterday today
monday tuesday wednesday thursday friday saturday sunday
january february march april may june july august september october november december
police officer officers court station street road square hospital city canton state
der die das den dem des ein eine einen einem einer und aber dann als nach vor während
am im an auf in von zu mit bei aus ich er sie wir es mein meine sein seine ihr ihre
gestern heute morgen abend nacht montag dienstag mittwoch donnerstag freitag samstag sonntag
januar februar märz mai juni juli august oktober dezember
polizei kantonspolizei stadtpolizei polizist polizistin polizisten beamte beamter beamten
gericht staatsanwaltschaft spital krankenhaus notaufnahme arzt ärztin bahnhof strasse straße platz
mann frau herr herrn person leute freund freundin bruder schwester mutter vater
mr mrs ms dr sergeant monsieur madame mme mlle wachtmeister господин госпожа
le la les un une des et mais puis quand après avant pendant au aux du dans sur pour avec par
je il elle nous ils elles mon ma mes son sa ses hier aujourd'hui soir nuit
lundi mardi mercredi jeudi vendredi samedi dimanche
janvier février mars avril juin juillet août septembre octobre novembre décembre
gendarmerie policier policière tribunal hôpital gare rue place
и но потом когда после до во в на из к с у по я он она мы они мой моя его её их
вчера сегодня вечером ночью понедельник вторник среда четверг пятница суббота воскресенье
полиция полицейский полицейские суд больница вокзал улица площадь
`
    .split(/\s+/)
    .filter(Boolean),
);
/**
 * Words that make a run of capitals a law, a code or an institution, not a
 * person: "Criminal Procedure Code", "Bundesgericht", "Code pénal",
 * "Уголовный кодекс". Three kinds, so a surname like Lawson, Courtney or
 * Banks is never caught by a word inside it:
 *
 *   whole      the word itself (an "s" plural allowed);
 *   inside     German compounds: the word anywhere in a longer one;
 *   start      Russian stems, any case ending after them.
 */
const INSTITUTION_WHOLE = new Set(
  `
code act law statute procedure criminal civil penal federal constitution constitutional
regulation ordinance article section paragraph court tribunal ministry department office
council commission committee agency authority police prosecutor prosecution government
parliament university school hospital clinic insurance association foundation
institute service national supreme district cantonal state city municipal public
stpo stgb zgb bv svg btmg
rat amt bund kanton artikel absatz abs ziff schule
loi code pénal procédure cour ministère conseil office département préfecture parquet
gendarmerie université école hôpital fédéral fédérale cantonal cantonale commune ville tribunal
суд суда суде судом суду суды судов статья статьи статье статью
`
    .split(/\s+/)
    .filter(Boolean),
);
const INSTITUTION_INSIDE = [
  'gesetz',
  'gericht',
  'ordnung',
  'verfassung',
  'ministerium',
  'behörde',
  'polizei',
  'staatsanwalt',
  'verwaltung',
  'departement',
  'kommission',
  'regierung',
  'universität',
  'hochschule',
  'versicherung',
  'krankenkasse',
  'stiftung',
  'bundes',
  'kantons',
  'prozess',
];
const INSTITUTION_START = [
  'кодекс',
  'закон',
  'уголовн',
  'процессуальн',
  'гражданск',
  'конституц',
  'министерств',
  'ведомств',
  'управлени',
  'прокуратур',
  'полици',
  'правительств',
  'университет',
  'больниц',
  'федеральн',
];

const institutionWord = (raw: string) => {
  const word = raw.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  if (!word) return false;
  return (
    INSTITUTION_WHOLE.has(word) ||
    (word.endsWith('s') && INSTITUTION_WHOLE.has(word.slice(0, -1))) ||
    INSTITUTION_INSIDE.some((part) => word.includes(part)) ||
    INSTITUTION_START.some((stem) => word.startsWith(stem))
  );
};

/**
 * Whether a name is plausibly a person's: it starts with a capital letter,
 * has at least two letters, at least one word of two letters or more, and
 * no word of a law, a code or an institution. A single "G" is not a person;
 * nor is "Criminal Procedure Code".
 */
export function plausiblePersonName(name: string): boolean {
  const trimmed = name.trim();
  if (!/^\p{Lu}/u.test(trimmed)) return false;
  const words = trimmed.split(/\s+/);
  if ((trimmed.match(/\p{L}/gu) ?? []).length < 2) return false;
  if (!words.some((word) => (word.match(/\p{L}/gu) ?? []).length >= 2)) return false;
  return !words.some(institutionWord);
}

const isPlaceWord = (word: string) =>
  /(strasse|straße|gasse|platz|weg|bahnhof|street|road|avenue|rue|polizei)$/i.test(word);

// ------------------------------------------------------------------ check

interface Hit {
  term: string;
  block: Segment['block'];
  sentence: string;
}

function eachMatch(segments: Segment[], pattern: RegExp, visit: (hit: Hit) => void) {
  for (const segment of segments) {
    for (const sentence of sentences(segment.text)) {
      for (const match of sentence.matchAll(pattern))
        visit({ term: match[0].trim(), block: segment.block, sentence });
    }
  }
}

function dedupe<T extends Finding>(findings: T[]): T[] {
  const seen = new Set<string>();
  return findings.filter((finding) => {
    const key = finding.term.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function collect(segments: Segment[], pattern: RegExp): Finding[] {
  const out: Finding[] = [];
  eachMatch(segments, pattern, (hit) =>
    out.push({ term: hit.term, block: hit.block, excerpt: shorten(hit.sentence) }),
  );
  return dedupe(out);
}

function venuesIn(segments: Segment[]): Finding[] {
  const out: Finding[] = [];
  for (const pattern of [VENUE_BEFORE, VENUE_AFTER, VENUE_RU])
    eachMatch(segments, pattern, (hit) =>
      out.push({
        term: hit.term.replace(/^[«"“„]|[»"”“]$/g, ''),
        block: hit.block,
        excerpt: shorten(hit.sentence),
      }),
    );
  // A longer match wins over one inside it ("Bar Lindenhof" over "Lindenhof Bar").
  return dedupe(out).filter(
    (v, _, all) =>
      !all.some((o) => o !== v && o.term.length > v.term.length && o.term.includes(v.term)),
  );
}

/** A name run, with leading words that are not names dropped. */
function trimRun(run: string): string | null {
  const words = run.split(/\s+/);
  while (words.length && NOT_NAMES.has(words[0].toLowerCase())) words.shift();
  if (words.length < 2) return null;
  if (
    words.some(
      (w) =>
        NOT_NAMES.has(w.toLowerCase()) &&
        !/^(?:von|van|de|der|den|di|da|du|le|la|al|ben|bin)$/.test(w),
    )
  )
    return null;
  if (words.some(isPlaceWord)) return null;
  const name = words.join(' ');
  return plausiblePersonName(name) ? name : null;
}

function peopleIn(segments: Segment[], venues: Finding[]): PersonFinding[] {
  const venueText = venues.map((v) => v.term);
  const names: Hit[] = [];
  eachMatch(segments, TITLED, (hit) => {
    const name = hit.term.replace(new RegExp('^(?:' + TITLES.join('|') + ')\\s+', 'u'), '');
    if (!NOT_NAMES.has(name.split(/\s+/)[0].toLowerCase()) && plausiblePersonName(name))
      names.push({ ...hit, term: name });
  });
  eachMatch(segments, NAME_RUN, (hit) => {
    const name = trimRun(hit.term);
    if (!name) return;
    if (venueText.some((venue) => venue.includes(name) || name.includes(venue))) return;
    names.push({ ...hit, term: name });
  });
  // "Keller" alone counts once "Marco Keller" is known; a name is one person.
  const people = dedupe(
    names.map((hit) => ({
      term: hit.term,
      block: hit.block,
      excerpt: shorten(hit.sentence),
      accused: false,
    })),
  ).filter(
    (p, _, all) =>
      !all.some((o) => o !== p && o.term.length > p.term.length && o.term.endsWith(p.term)),
  );
  return people.map((person) => ({ ...person, accused: accusedIn(segments, person.term) }));
}

/** Whether any sentence that names the person (or their surname) accuses someone. */
function accusedIn(segments: Segment[], name: string): boolean {
  const mention = mentionPattern(name);
  return segments.some((segment) =>
    sentences(segment.text).some((sentence) => {
      mention.lastIndex = 0;
      if (!mention.test(sentence)) return false;
      ACCUSATION.lastIndex = 0;
      return ACCUSATION.test(sentence);
    }),
  );
}

/** The full name, or the surname alone (with a title before it, if any). */
function mentionPattern(name: string): RegExp {
  const words = name.trim().split(/\s+/);
  const surname =
    words.length > 1 && words[words.length - 1].length >= 3 ? words[words.length - 1] : null;
  const title = '(?:(?:' + TITLES.join('|') + ')\\s+)?';
  const alternatives = [escape(name.trim()), ...(surname ? [escape(surname)] : [])];
  return new RegExp(
    NOT_LETTER_BEFORE + title + '(?:' + alternatives.join('|') + ')' + NOT_LETTER_AFTER,
    'gu',
  );
}

/** Run the rules over the account's text. */
export function checkAccount(segments: Segment[]): CheckResult {
  const venues = venuesIn(segments);
  return {
    people: peopleIn(segments, venues),
    venues,
    proceedings: collect(segments, PROCEEDINGS),
    ownOffences: collect(segments, OWN_OFFENCES),
    medical: collect(segments, MEDICAL),
    immigration: collect(segments, IMMIGRATION),
    by: 'rules',
  };
}

// ---------------------------------------------------------- model's names

export interface ModelNames {
  people: { name: string; accused?: boolean }[];
  venues: string[];
}

/** Add the names a model found that the rules missed, if they really are in the text. */
export function mergeModelFindings(
  result: CheckResult,
  segments: Segment[],
  model: ModelNames,
): CheckResult {
  const locate = (name: string): Hit | null => {
    const pattern = new RegExp(NOT_LETTER_BEFORE + escape(name) + NOT_LETTER_AFTER, 'u');
    for (const segment of segments)
      for (const sentence of sentences(segment.text))
        if (pattern.test(sentence)) return { term: name, block: segment.block, sentence };
    return null;
  };
  const known = (list: Finding[], name: string) =>
    list.some(
      (f) =>
        f.term.toLowerCase().includes(name.toLowerCase()) ||
        name.toLowerCase().includes(f.term.toLowerCase()),
    );

  const people = [...result.people];
  const venues = [...result.venues];
  let added = false;
  for (const person of model.people.slice(0, 30)) {
    const name = person.name?.trim();
    if (!name || name.length > 80 || known(people, name) || known(venues, name)) continue;
    // A model sometimes offers a law ("Criminal Procedure Code") or a stray letter.
    if (!plausiblePersonName(name)) continue;
    const hit = locate(name);
    if (!hit) continue;
    people.push({
      term: name,
      block: hit.block,
      excerpt: shorten(hit.sentence),
      accused: !!person.accused || accusedIn(segments, name),
    });
    added = true;
  }
  for (const venue of model.venues.slice(0, 30)) {
    const name = venue?.trim();
    if (!name || name.length > 80 || known(venues, name) || known(people, name)) continue;
    const hit = locate(name);
    if (!hit) continue;
    venues.push({ term: name, block: hit.block, excerpt: shorten(hit.sentence) });
    added = true;
  }
  return added ? { ...result, people, venues, by: 'rules+model' } : result;
}

// ------------------------------------------------------- replace a name

export interface Replacement {
  /** The first time: "a man". */
  first: string;
  /** Every time after: "the man". */
  later: string;
}

const atSentenceStart = (before: string) =>
  before.trim() === '' || /[.!?…:]\s*$|\n\s*$/.test(before);
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Replace a person's name everywhere in the account: the first mention
 * becomes `first`, later ones `later`; the surname alone (and "Mr Keller")
 * counts as a mention. A replacement that starts a sentence is capitalised.
 */
export function replaceNameInAccount(
  account: FirstPersonAccount,
  name: string,
  words: Replacement,
): FirstPersonAccount {
  const pattern = mentionPattern(name);
  let seen = false;
  const swap = (text: string) =>
    text.replace(pattern, (_match, offset: number, whole: string) => {
      const word = seen ? words.later : words.first;
      seen = true;
      return atSentenceStart(whole.slice(0, offset)) ? capitalise(word) : word;
    });
  // Reading order, so "first" lands on the first mention a reader meets.
  const title = swap(account.title);
  const happened = swap(account.happened);
  const known = account.known.map((item) => ({ ...item, text: swap(item.text) }));
  const documents = account.documents.map((doc) => ({ ...doc, caption: swap(doc.caption) }));
  const asking = swap(account.asking);
  return { title, happened, known, documents, asking };
}
