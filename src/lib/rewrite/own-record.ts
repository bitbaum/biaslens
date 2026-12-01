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

const FIRST_SINGULAR = /\b(i|i'm|i've|ich|je)\b|\bj['’]/i;
const NEGATION =
  /\b(not|no|never|neither|nor|kein\w*|nicht|nie|niemals|weder|ne|n['’]|pas|jamais|aucun\w*)\b|n['’]t\b/i;
/** Words for a job, a role, a membership, an involvement, or knowing of something. */
const ROLE =
  /\b(executive|employee|employed|officer|director|manager|member|staff|role|position|post|part of|involved|affiliated|work(?:s|ed|ing)? (?:for|at)|aware|knowledge|knew|führungskraft|leitend\w*|funktion|position|rolle|amt|mitglied|angestellt\w*|mitarbeiter\w*|beschäftigt|tätig|beteiligt|eingebunden|teil (?:der|des|von)|arbeite\w* (?:für|bei)|kenntnis|gewusst|wusste|dirigeant\w*|cadre|employé\w*|membre|rôle|fonction|poste|impliqué\w*|travaill\w+ (?:pour|chez)|connaissance|au courant)\b/i;

/**
 * First-person sentences in which the speaker denies a job, a role, a
 * membership, an involvement or knowing of something. Whether a real person
 * holds a post is a fact, not a position: a simulation never decides it.
 * (Seen live: a simulated Palantir executive saying she was no such thing.)
 */
export function selfDenials(text: string): string[] {
  return sentences(text).filter(
    (sentence) => FIRST_SINGULAR.test(sentence) && NEGATION.test(sentence) && ROLE.test(sentence),
  );
}

const ORDINAL =
  /^\s*(?:erstens|zweitens|drittens|viertens|fünftens|sechstens|first(?:ly)?|second(?:ly)?|third(?:ly)?|fourth(?:ly)?|fifth(?:ly)?|premièrement|deuxièmement|troisièmement|quatrièmement|\d\.)[\s,:]/i;

/** A rebuttal by numbers ("Erstens… Zweitens… Drittens…"): three paragraphs or more that open with one. */
export function pointByPoint(text: string): boolean {
  return text.split(/\n+/).filter((paragraph) => ORDINAL.test(paragraph)).length >= 3;
}
