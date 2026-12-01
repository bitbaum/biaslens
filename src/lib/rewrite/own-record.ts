/**
 * Claims a simulated person makes about their own record: their life, career,
 * party or companies. Used twice: by `writeRewrite`, which sends a draft back
 * once when the speaker states a figure or a growth the article does not
 * report; and by the voice eval, which counts what is left unmarked.
 */
import type { VoiceNotes } from './run';

/** The same normalisation as passage matching: no accents, no punctuation, lower case. */
export function plainText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Sentence ends: a stop, then space or the end. A decimal point (5.5) is not one. */
const SENTENCE_END = /(?<=[.!?…]["»“”']?)\s+(?=\S)/;
const OWN =
  /\b(i|i'm|i've|i'd|my|me|we|our|us|ich|mir|mich|mein\w*|wir|uns|unser\w*|je|j['’]|moi|mon|ma|mes|nous|notre|nos)\b/i;
/** Signs that a sentence reports something that happened: a year, or a past-tense form. */
const PAST =
  /\b(1[89]\d\d|20\d\d)\b|\b(was|were|did|had|met|said|told|paid|signed|decided|founded|voted|habe|hatte|war|waren|wurde|traf|sagte|zahlte|gründete|stimmte|ai|avais|étais|fus|j['’]ai)\b/i;
/** A figure or a growth: what a reader would take as a fact about the record. */
const FIGURE =
  /\d|\b(doubled|tripled|quadrupled|halved|percent|per cent|verdoppelt|verdreifacht|vervierfacht|halbiert|prozent|doublé|triplé|pour cent)\b/i;

const contentWords = (text: string) =>
  plainText(text)
    .split(' ')
    .filter((word) => word.length >= 5);
const numbers = (text: string) =>
  text.match(/\d[\d'’.,]*/g)?.map((n) => n.replace(/[’'.,]/g, '')) ?? [];

function sentences(text: string): string[] {
  return text
    .split(SENTENCE_END)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function supported(sentence: string, articleWords: Set<string>): boolean {
  const words = contentWords(sentence);
  return (
    words.length > 0 && words.filter((word) => articleWords.has(word)).length / words.length >= 0.7
  );
}

/**
 * First-person sentences that state a figure or a growth the article does not
 * report: a number it does not contain, or a word like "tripled". These are
 * facts about a real person's record that the reader cannot check.
 */
export function ownRecordFigures(text: string, article: string | null): string[] {
  const source = article ?? '';
  const inArticle = new Set(numbers(source));
  const articleWords = new Set(contentWords(source));
  return sentences(text).filter((sentence) => {
    if (!OWN.test(sentence) || !FIGURE.test(sentence)) return false;
    const missing = numbers(sentence).filter((n) => !inArticle.has(n));
    const growth =
      /doubled|tripled|quadrupled|halved|verdoppelt|verdreifacht|vervierfacht|halbiert|doublé|triplé/i.test(
        sentence,
      );
    return missing.length > 0 || (growth && !supported(sentence, articleWords));
  });
}

/**
 * Sentences in which the speaker reports their own past (first person and a
 * year or a past-tense form) that neither the article supports nor a position
 * note marks. Coarse on purpose: a reader of the eval checks each one.
 */
export function unmarkedOwnPast(
  text: string,
  article: string | null,
  notes: VoiceNotes | null,
): string[] {
  const articleWords = new Set(contentWords(article ?? ''));
  const marked = (notes?.notes ?? []).map((note) => plainText(note.quote));
  return sentences(text).filter((sentence) => {
    if (!OWN.test(sentence) || !PAST.test(sentence)) return false;
    const plain = plainText(sentence);
    if (marked.some((quote) => quote && (plain.includes(quote) || quote.includes(plain))))
      return false;
    return !supported(sentence, articleWords);
  });
}

/** Roles and ties a person has to an organisation: what a denial of who they are names. */
const ROLE_EN =
  '(?:executive|employee|officer|director|manager|member|staff|adviser|advisor|founder|co-?founder|owner|shareholder|investor|chair(?:man|woman|person)?|president|ceo|head|partner|consultant|part of|involved|affiliated|employed|on the board)';
const ROLE_DE =
  '(?:führungskraft|manager\\w*|mitarbeiter\\w*|angestellt\\w*|mitglied|teil|beteiligt|eingebunden|tätig|verantwortlich|chef\\w*|leiter\\w*|direktor\\w*|gründer\\w*|berater\\w*|aktionär\\w*|investor\\w*|verwaltungsrat\\w*|vorstand\\w*)';
const ROLE_FR =
  '(?:membre|dirigeant\\w*|employé\\w*|cadre|impliqué\\w*|responsable|fondat\\w*|associé\\w*|conseill\\w*|actionnaire|administrat\\w*)';

/**
 * A speaker denying their own job, role, tie or knowledge, in the shapes that
 * sentence takes. Narrow on purpose: "my position is…", "Canada's role is
 * not…" and "I don't know why…" are opinions, not denials of who one is.
 */
const DENIALS: RegExp[] = [
  // English
  new RegExp(
    `\\bI(?:'m|’m| am| was)\\s+(?:not|never|no longer)\\b[^.!?,;:]{0,40}\\b${ROLE_EN}\\b`,
    'i',
  ),
  new RegExp(`\\bI\\s+(?:have|had)\\s+never\\s+been\\b[^.!?,;:]{0,40}\\b${ROLE_EN}\\b`, 'i'),
  /\bI\s+(?:have|had)\s+(?:no|never had any)\s+(?:role|involvement|stake|position|say|knowledge|part)\s+(?:in|at|with|of)\b/i,
  /\bI\s+(?:have\s+)?never\s+worked\s+(?:for|at|with)\b/i,
  /\bI\s+(?:knew|know)\s+nothing\s+(?:of|about)\b/i,
  /\bI\s+(?:was|am)\s+not\s+aware\s+of\b/i,
  // German
  new RegExp(
    `\\bich\\s+(?:bin|war)\\s+(?:kein\\w*|nicht|nie|niemals)\\b[^.!?,;:]{0,60}\\b${ROLE_DE}\\b`,
    'i',
  ),
  new RegExp(
    `\\bich\\s+(?:nicht|nie|niemals|kein\\w*)\\b[^.!?,;:]{0,60}\\b${ROLE_DE}\\s+(?:bin|war)\\b`,
    'i',
  ),
  /\bich\s+(?:habe|hatte)\s+(?:kein\w*|nie)\b[^.!?,;:]{0,60}\b(?:kenntnis|rolle|funktion|amt|beteiligung|verbindung)\b/i,
  /\bich\s+(?:habe|hatte)\s+nie\b[^.!?,;:]{0,60}\b(?:gearbeitet|gewusst)\b/i,
  /\bich\s+wusste\s+nichts\b/i,
  // French
  new RegExp(
    `\\bje\\s+ne\\s+(?:suis|étais)\\s+(?:pas|plus|jamais)\\b[^.!?,;:]{0,40}\\b${ROLE_FR}\\b`,
    'i',
  ),
  /\bje\s+n['’](?:ai|avais)\s+(?:aucun\w*|jamais)\b[^.!?,;:]{0,40}\b(?:rôle|fonction|poste|connaissance|lien|part)\b/i,
  /\bje\s+n['’](?:ai|avais)\s+jamais\s+travaillé\b/i,
  /\bje\s+n['’]étais\s+pas\s+au\s+courant\b/i,
];

/**
 * First-person sentences in which the speaker denies a job, a role, a
 * membership, an involvement or knowing of something. Whether a real person
 * holds a post is a fact, not a position: a simulation never decides it.
 * (Seen live: a simulated Palantir executive saying she was no such thing.)
 */
export function selfDenials(text: string): string[] {
  return sentences(text).filter((sentence) => DENIALS.some((pattern) => pattern.test(sentence)));
}

const ORDINAL =
  /^\s*(?:erstens|zweitens|drittens|viertens|fünftens|sechstens|first(?:ly)?|second(?:ly)?|third(?:ly)?|fourth(?:ly)?|fifth(?:ly)?|premièrement|deuxièmement|troisièmement|quatrièmement|\d\.)[\s,:]/i;

/** A rebuttal by numbers ("Erstens… Zweitens… Drittens…"): three paragraphs or more that open with one. */
export function pointByPoint(text: string): boolean {
  return text.split(/\n+/).filter((paragraph) => ORDINAL.test(paragraph)).length >= 3;
}

/**
 * Does the opening of an answer take up the text it answers? Its first
 * paragraph must name that voice and restate one particular sentence of that
 * text: at least half of that sentence's longer words, and at least three.
 * Naming the voice and talking about the article does not count. (Seen live:
 * replies that answered the article again, naming the earlier voice in passing.)
 */
export function engagesEarlier(text: string, earlier: { name: string; text: string }): boolean {
  const opening = text.split(/\n{2,}/)[0] ?? '';
  const surname = plainText(earlier.name).split(' ').pop() ?? '';
  if (!surname || !` ${plainText(opening)} `.includes(` ${surname} `)) return false;
  // Word stems by their first six letters, so "liefere" meets "liefern".
  const stem = (word: string) => word.slice(0, 6);
  const said = new Set(contentWords(opening).map(stem));
  return sentences(earlier.text).some((sentence) => {
    const words = [...new Set(contentWords(sentence).map(stem))].filter(
      (word) => word !== stem(surname),
    );
    if (words.length < 3) return false;
    const shared = words.filter((word) => said.has(word)).length;
    return shared >= 3 && shared >= words.length / 2;
  });
}
