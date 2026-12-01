/** Words of the rewrite studio and the labels every rewrite carries. */
import { spellTree } from '@bitbaum/langkit';
import { localizeSpelling, type OutputLanguage } from './languages';
import type { RewriteForm, RewriteLength, VoiceKind } from './rewrite-modes';
import { BRAND } from '@/lib/config/brand';

export interface RewriteCopy {
  title: string;
  intro: string;
  formLabel: string;
  forms: Record<RewriteForm, string>;
  voiceLabel: string;
  voices: Record<VoiceKind, string>;
  lengthLabel: string;
  lengths: Record<RewriteLength, string>;
  axesLabel: string;
  outletLabel: string;
  personLabel: string;
  personPlaceholder: string;
  personHint: string;
  write: string;
  writing: string;
  requestFailed: string;
  stopWaiting: string;
  stoppingHint: string;
  optionsChanged: string;
  original: string;
  result: string;
  copy: string;
  copied: string;
  /** Link under a simulation: it is kept on that person's or outlet's profile. */
  onProfile: string;
  /** Why a simulated person's text says what it says. */
  notes: {
    title: string;
    hint: string;
    basis: Record<'assumed' | 'known' | 'article', string>;
    explain: Record<'assumed' | 'known' | 'article', string>;
    close: string;
    /** Ways out of a note, for a reader who wants to check it. */
    lookUp: string;
    openArticle: string;
    seeReading: string;
    askAi: string;
    askQuestion: (quote: string) => string;
    askSend: string;
    asking: string;
    askNote: string;
    askFrom: string;
    change: string;
    changeLabel: string;
    changePlaceholder: string;
    changeSubmit: string;
    corrected: string;
    /** When the pass that marks where each position comes from could not run. */
    missing: string;
    none: string;
    /** Every marked position is assumed: nothing ties the text to the article or the record. */
    allAssumed: string;
  };
  /** Who made a simulation: it is written in someone's voice by somebody. */
  by: {
    /** "AI Peter Thiel": how a simulated voice is named everywhere. */
    aiName: (name: string) => string;
    wrote: (author: string, voice: string) => string;
    brought: (author: string, voice: string) => string;
    anonymous: string;
    yours: (author: string) => string;
    signIn: string;
    signInLink: string;
    ask: (name: string) => string;
    asking: string;
    /** While queued work waits: how many are ahead, then that it is being written. */
    queued: (ahead: number) => string;
    running: string;
  };
  /** What goes with a shared simulation's link: it must carry the label by itself. */
  shareText: (title: string, name: string, article: string) => string;
  /** Writing a simulation in the reader's own AI app, or by hand. */
  ownApp: {
    summary: string;
    intro: string;
    step1: string;
    copyPrompt: string;
    copied: string;
    openIn: (app: string) => string;
    step2: string;
    pasteLabel: string;
    pastePlaceholder: string;
    step3: string;
    publish: string;
    checking: string;
    refused: string;
    supplied: string;
  };
  /** Which model writes a simulated voice. */
  model: {
    free: string;
    own: (label: string) => string;
    add: string;
    change: string;
    wrote: (model: string) => string;
    weak: string;
    /** On the public page: the model, as a link to its profile, and what it is. */
    writtenBy: string;
    about: string;
    stronger: string;
  };
  /** Who else could answer the article. */
  others: {
    title: string;
    hint: string;
    mentioned: string;
    outside: string;
    historic: string;
    ask: (name: string) => string;
  };
  send: string;
  again: string;
  facts: (kept: number, total: number) => string;
  changed: string;
  dropped: string;
  added: string;
  noAdded: string;
  pickPerson: string;
  omitted: string;
  evidence: (count: number) => string;
  investigationLabel: string;
  investigationHint: string;
  personErrors: Record<
    'not_found' | 'not_public_voice' | 'ambiguous' | 'lookup_failed' | 'opted_out',
    string
  >;
  /** One-tap ways to write a text again. */
  restyle: {
    title: string;
    options: Record<'sharper' | 'calmer' | 'shorter' | 'longer' | 'another', string>;
    hint: string;
    from: string;
  };
  labels: {
    neutral: string;
    perspective: (premises: string) => string;
    outlet: (name: string) => string;
    person: (name: string) => string;
    /** A simulation of someone who has died: a thought experiment, and it says so. */
    personHistoric: (name: string, died: string) => string;
    /** A simulation written outside BiasLens and pasted in. */
    personSupplied: (name: string) => string;
    /** Approved by the profile's verified holder; still written by AI. `date` is already formatted. */
    personApproved: (name: string, date: string) => string;
    /** Written again by AI from what the profile's verified holder said to change. */
    personChangedByHolder: (name: string) => string;
    /** Written by the profile's verified holder themselves. */
    personOwn: (name: string) => string;
    biaslens: string;
    letter: string;
    me: string;
  };
}

const en: RewriteCopy = {
  requestFailed: 'The rewrite could not be written. Check your connection and try again.',
  stopWaiting: 'Stop waiting',
  stoppingHint: 'Stopping the wait does not undo a rewrite already saved by the server.',
  optionsChanged: 'The source or options changed while writing. Your choices were kept. Try again.',

  investigationLabel: 'Evidence from an investigation (optional)',
  investigationHint:
    'Paste the link of a saved investigation. The rewrite may then cite its linked study findings, each marked [E1], [E2]…',
  omitted: 'What the original leaves out',
  evidence: (count) =>
    `Cites ${count} finding${count === 1 ? '' : 's'} from linked studies; each is marked in the text.`,
  title: 'Rewrite studio',
  intro:
    'The same facts, told another way — or an answer to the article. Every result says who wrote it: AI, from this article’s facts.',
  formLabel: 'What to write',
  forms: { rewrite: 'Rewrite the article', response: 'Write a response' },
  voiceLabel: 'In which voice',
  voices: {
    neutral: 'Neutral',
    perspective: 'From stated values',
    outlet: 'As an outlet',
    person: 'As a public figure',
    biaslens: `${BRAND.name}`,
    letter: 'Letter to the editor',
    me: 'My reply',
  },
  lengthLabel: 'Length',
  lengths: { short: 'Short', full: 'Full' },
  axesLabel: 'Choose one or two value premises',
  outletLabel: 'Outlet',
  personLabel: 'Public figure',
  personPlaceholder: 'Full name, e.g. a columnist or politician',
  personHint:
    'Only people with a public body of work (checked on Wikidata). The text is labelled as a simulation they did not write.',
  write: 'Write it',
  writing: 'Writing…',
  original: 'Original',
  result: 'Rewrite',
  copy: 'Copy the text',
  copied: 'Copied',
  onProfile: 'Kept on their profile, next to their own work',
  notes: {
    title: 'Why it reads this way',
    hint: 'Tap a marked passage to see where the position comes from.',
    basis: { assumed: 'Assumed', known: 'From their record', article: 'From the article' },
    explain: {
      assumed: `Assumed by AI. They have not said this, as far as ${BRAND.name} knows. Why it was written:`,
      known: `The AI says this is on their public record. ${BRAND.name} has not checked the reference:`,
      article: 'The article itself reports this of them:',
    },
    close: 'Close',
    lookUp: 'Look this up',
    openArticle: 'Open the article',
    seeReading: 'See how the article was read',
    askAi: 'Ask AI about this',
    askQuestion: (quote) => `What in the article supports or contradicts this: «${quote}»?`,
    askSend: 'Ask',
    asking: 'Reading the article…',
    askNote:
      'The answer uses only the article’s own text, read again now. It is written by AI and can be wrong; check the passage it quotes.',
    askFrom: 'Passage from the article',
    change: 'Not their view? Change it',
    changeLabel: 'What would they hold instead?',
    changePlaceholder: 'In a sentence: the position they would take here',
    changeSubmit: 'Write it again with this change',
    corrected: 'Written again after a reader changed an assumed position.',
    missing:
      'The marks could not be made for this text: nothing here says which positions come from the article, from their record, or were assumed. Anything beyond the article’s facts is unchecked.',
    none: 'No position in this text could be traced. Read it as assumed throughout.',
    allAssumed:
      'Every position marked here is assumed. Nothing in this text is tied to the article or to their public record, so read it as a guess.',
  },
  by: {
    aiName: (name) => `AI ${name}`,
    wrote: (author, voice) => `Asked for by ${author}. Written by AI in the voice of ${voice}.`,
    brought: (author, voice) =>
      `Brought by ${author}: written outside ${BRAND.name}, by them or their AI, in the voice of ${voice}.`,
    anonymous: 'Asked for by a reader who was not signed in.',
    yours: (author) => `Published with your name on it: ${author}.`,
    signIn: 'You are not signed in, so this is published without your name.',
    signInLink: 'Sign in to put your name on what you make',
    ask: (name) => `Write AI ${name}’s answer`,
    asking: 'Writing…',
    queued: (ahead) => (ahead > 0 ? `In the queue, ${ahead} ahead of you…` : 'Next in the queue…'),
    running: 'Writing it now. This takes up to a minute…',
  },
  shareText: (title, name, article) =>
    `“${title}”: how ${name} might answer “${article}”. An AI simulation, not written by ${name}.`,
  ownApp: {
    summary: 'Write it in your own AI app, or yourself',
    intro: `Already pay for ChatGPT, Claude or another assistant? Take ${BRAND.name}’s prompt there and bring the answer back. Or write the answer by hand. ${BRAND.name} formats it, checks it, marks where each position comes from and publishes it under the simulation label.`,
    step1: '1. Copy the prompt',
    copyPrompt: 'Copy the prompt',
    copied: 'Copied. Paste it into your AI app.',
    openIn: (app) => `Open ${app}`,
    step2: '2. Paste the answer, or write it yourself',
    pasteLabel: 'The answer',
    pastePlaceholder: 'Paste what your AI app wrote, or write here',
    step3: '3. Publish',
    publish: 'Format, check and publish',
    checking: 'Checking…',
    refused: 'It cannot be published as it is. Change these passages and try again:',
    supplied: `Written outside ${BRAND.name} and pasted here; checked before it was published.`,
  },
  model: {
    free: 'Written by a free AI model. A stronger model sounds far more like the person.',
    own: (label) => `Written by your own model (${label}).`,
    add: 'Use your own model',
    change: 'Change',
    wrote: (model) => `Model: ${model}.`,
    weak: 'A free model: it answers the points but rarely sounds like the person.',
    writtenBy: 'Written by the AI model',
    about:
      'A free model, not the strongest: it answers the points but rarely sounds like the person.',
    stronger: 'How to use a stronger model',
  },
  others: {
    title: 'Who else could answer?',
    hint: 'Names suggested by AI from the article. Who each one is comes from Wikidata. Each answer is a labelled simulation.',
    mentioned: 'named in the article',
    outside: 'not in the article',
    historic: 'a voice from history',
    ask: (name) => `Write ${name}’s answer`,
  },
  send: 'Send this with a reply',
  again: 'Write another',
  facts: (kept, total) => `${kept} of ${total} facts from the original kept.`,
  changed: 'Changed',
  dropped: 'Left out',
  added: 'Added — not in the original',
  noAdded: 'No facts were added that the original does not contain.',
  pickPerson: 'Which one do you mean?',
  personErrors: {
    not_found: 'No public figure with that name was found on Wikidata.',
    not_public_voice: `This person has no public body of work that ${BRAND.name} can simulate. Private people are never simulated.`,
    ambiguous: 'Several public figures share that name.',
    lookup_failed: 'Wikidata could not be reached to check the name. Try again shortly.',
    opted_out: 'This person asked not to be simulated.',
  },
  restyle: {
    title: 'Write it again',
    options: {
      sharper: 'Sharper',
      calmer: 'Calmer',
      shorter: 'Shorter',
      longer: 'Longer',
      another: 'Another take',
    },
    hint: 'Same positions, another tone or length. The new text gets its own page and the same label.',
    from: 'Written again from an earlier version',
  },
  labels: {
    neutral: 'Neutral version, written by AI from the same facts',
    perspective: (premises) => `Written by AI from these value premises: ${premises}`,
    outlet: (name) =>
      `Simulation · not written by ${name}. Written by AI from this article’s facts.`,
    person: (name) =>
      `Simulation · not written or approved by ${name}. Written by AI in the style of their public work, from this article’s facts.`,
    personHistoric: (name, died) =>
      `Simulation · ${name} died in ${died} and wrote none of this. A thought experiment written by AI from their work and this article’s facts.`,
    personSupplied: (name) =>
      `Simulation · not written or approved by ${name}. Written outside ${BRAND.name}, by a reader or their AI, and pasted here.`,
    personApproved: (name, date) =>
      `Simulation · approved by ${name} on ${date}. Written by AI, not by ${name}; ${name} read it and approved it.`,
    personChangedByHolder: (name) =>
      `Simulation · changed by ${name}. Written again by AI from what ${name} said to change; not approved yet.`,
    personOwn: (name) => `Written by ${name}, who holds this profile. Not written by AI.`,
    biaslens: `Response written by ${BRAND.name} AI`,
    letter: 'Draft letter to the editor, written by AI',
    me: `Draft reply written with ${BRAND.name} — edit it before you send it`,
  },
};

const de: RewriteCopy = {
  requestFailed:
    'Die Neufassung konnte nicht geschrieben werden. Prüfe deine Verbindung und versuche es erneut.',
  stopWaiting: 'Nicht weiter warten',
  stoppingHint:
    'Das Beenden des Wartens macht eine bereits auf dem Server gespeicherte Neufassung nicht rückgängig.',
  optionsChanged:
    'Quelle oder Optionen haben sich während des Schreibens geändert. Deine Auswahl bleibt erhalten. Versuche es erneut.',

  investigationLabel: 'Belege aus einer Untersuchung (optional)',
  investigationHint:
    'Link einer gespeicherten Untersuchung einfügen. Die Fassung darf dann deren verknüpfte Studienbefunde zitieren, jeweils markiert [E1], [E2]…',
  omitted: 'Was das Original weglässt',
  evidence: (count) =>
    `Zitiert ${count} Befund${count === 1 ? '' : 'e'} aus verknüpften Studien; jeder ist im Text markiert.`,
  title: 'Umschreib-Studio',
  intro:
    'Dieselben Fakten, anders erzählt – oder eine Antwort auf den Artikel. Jedes Ergebnis sagt, wer es schrieb: KI, aus den Fakten dieses Artikels.',
  formLabel: 'Was schreiben',
  forms: { rewrite: 'Artikel umschreiben', response: 'Antwort schreiben' },
  voiceLabel: 'In welcher Stimme',
  voices: {
    neutral: 'Neutral',
    perspective: 'Aus genannten Werten',
    outlet: 'Wie ein Medium',
    person: 'Wie eine öffentliche Person',
    biaslens: `${BRAND.name}`,
    letter: 'Leserbrief',
    me: 'Meine Antwort',
  },
  lengthLabel: 'Länge',
  lengths: { short: 'Kurz', full: 'Lang' },
  axesLabel: 'Eine oder zwei Wertehaltungen wählen',
  outletLabel: 'Medium',
  personLabel: 'Öffentliche Person',
  personPlaceholder: 'Voller Name, z. B. eine Kolumnistin oder ein Politiker',
  personHint:
    'Nur Personen mit öffentlichem Werk (auf Wikidata geprüft). Der Text ist als Simulation gekennzeichnet, die sie nicht geschrieben haben.',
  write: 'Schreiben',
  writing: 'Wird geschrieben…',
  original: 'Original',
  result: 'Umschrieben',
  copy: 'Text kopieren',
  copied: 'Kopiert',
  onProfile: 'Steht im Profil, neben den eigenen Werken',
  notes: {
    title: 'Warum es so geschrieben ist',
    hint: 'Tippe auf eine markierte Stelle, um zu sehen, woher die Position kommt.',
    basis: {
      assumed: 'Angenommen',
      known: 'Aus dem öffentlichen Werk',
      article: 'Aus dem Artikel',
    },
    explain: {
      assumed: `Von der KI angenommen. Soweit ${BRAND.name} weiß, hat die Person das nicht gesagt. Darum steht es hier:`,
      known: `Laut KI öffentlich belegt. ${BRAND.name} hat die Angabe nicht geprüft:`,
      article: 'Der Artikel selbst schreibt ihr das zu:',
    },
    close: 'Schließen',
    lookUp: 'Selbst nachschlagen',
    openArticle: 'Artikel öffnen',
    seeReading: 'Zur Lesart des Artikels',
    askAi: 'Die KI dazu fragen',
    askQuestion: (quote) => `Was im Artikel stützt oder widerlegt das: «${quote}»?`,
    askSend: 'Fragen',
    asking: 'Der Artikel wird gelesen…',
    askNote:
      'Die Antwort stützt sich nur auf den Text des Artikels, jetzt neu gelesen. Sie ist von KI geschrieben und kann falsch sein; prüfe die zitierte Stelle.',
    askFrom: 'Stelle aus dem Artikel',
    change: 'Nicht ihre Sicht? Ändern',
    changeLabel: 'Was würde sie stattdessen vertreten?',
    changePlaceholder: 'In einem Satz: die Position, die sie hier einnähme',
    changeSubmit: 'Mit dieser Änderung neu schreiben',
    corrected: 'Neu geschrieben, nachdem jemand eine angenommene Position geändert hat.',
    missing:
      'Die Markierungen konnten für diesen Text nicht erstellt werden: nichts zeigt, welche Positionen aus dem Artikel oder aus dem öffentlichen Werk stammen oder angenommen sind. Alles über die Fakten des Artikels hinaus ist ungeprüft.',
    none: 'Keine Position in diesem Text ließ sich zuordnen. Lies ihn durchgehend als angenommen.',
    allAssumed:
      'Jede hier markierte Position ist angenommen. Nichts in diesem Text ist durch den Artikel oder das öffentliche Werk belegt. Lies ihn als Vermutung.',
  },
  by: {
    aiName: (name) => `KI-${name}`,
    wrote: (author, voice) =>
      `Angefragt von ${author}. Von KI in der Stimme von ${voice} geschrieben.`,
    brought: (author, voice) =>
      `Eingebracht von ${author}: außerhalb von ${BRAND.name} geschrieben, selbst oder mit eigener KI, in der Stimme von ${voice}.`,
    anonymous: 'Angefragt von einer Leserin oder einem Leser ohne Anmeldung.',
    yours: (author) => `Mit deinem Namen veröffentlicht: ${author}.`,
    signIn: 'Du bist nicht angemeldet, darum erscheint das ohne deinen Namen.',
    signInLink: 'Anmelden, damit dein Name dabeisteht',
    ask: (name) => `Antwort von KI-${name} schreiben`,
    asking: 'Wird geschrieben…',
    queued: (ahead) =>
      ahead > 0 ? `In der Warteschlange, ${ahead} vor dir…` : 'Als Nächstes an der Reihe…',
    running: 'Wird jetzt geschrieben. Das dauert bis zu einer Minute…',
  },
  shareText: (title, name, article) =>
    `«${title}»: Wie ${name} auf «${article}» antworten könnte. Eine KI-Simulation, nicht von ${name} geschrieben.`,
  ownApp: {
    summary: 'In deiner eigenen KI-App schreiben, oder selbst',
    intro: `Du zahlst schon für ChatGPT, Claude oder einen anderen Assistenten? Nimm den Prompt von ${BRAND.name} mit und bring die Antwort zurück. Oder schreib die Antwort von Hand. ${BRAND.name} formatiert sie, prüft sie, markiert, woher jede Position kommt, und veröffentlicht sie mit dem Simulations-Hinweis.`,
    step1: '1. Prompt kopieren',
    copyPrompt: 'Prompt kopieren',
    copied: 'Kopiert. Füge ihn in deine KI-App ein.',
    openIn: (app) => `${app} öffnen`,
    step2: '2. Antwort einfügen oder selbst schreiben',
    pasteLabel: 'Die Antwort',
    pastePlaceholder: 'Füge ein, was deine KI-App geschrieben hat, oder schreib hier',
    step3: '3. Veröffentlichen',
    publish: 'Formatieren, prüfen und veröffentlichen',
    checking: 'Wird geprüft…',
    refused: 'So kann es nicht veröffentlicht werden. Ändere diese Stellen und versuch es erneut:',
    supplied: `Außerhalb von ${BRAND.name} geschrieben und hier eingefügt; vor der Veröffentlichung geprüft.`,
  },
  model: {
    free: 'Von einem kostenlosen KI-Modell geschrieben. Ein stärkeres Modell klingt deutlich mehr nach der Person.',
    own: (label) => `Von deinem eigenen Modell geschrieben (${label}).`,
    add: 'Eigenes Modell verwenden',
    change: 'Ändern',
    wrote: (model) => `Modell: ${model}.`,
    weak: 'Ein kostenloses Modell: Es beantwortet die Punkte, klingt aber selten nach der Person.',
    writtenBy: 'Geschrieben vom KI-Modell',
    about:
      'Ein kostenloses Modell, nicht das stärkste: Es beantwortet die Punkte, klingt aber selten nach der Person.',
    stronger: 'So nutzt du ein stärkeres Modell',
  },
  others: {
    title: 'Wer könnte noch antworten?',
    hint: 'Namen von der KI aus dem Artikel vorgeschlagen. Wer die Person ist, steht so bei Wikidata. Jede Antwort ist eine gekennzeichnete Simulation.',
    mentioned: 'im Artikel genannt',
    outside: 'nicht im Artikel',
    historic: 'eine Stimme aus der Geschichte',
    ask: (name) => `Antwort von ${name} schreiben`,
  },
  send: 'Mit einer Antwort senden',
  again: 'Noch eine Version',
  facts: (kept, total) => `${kept} von ${total} Fakten aus dem Original übernommen.`,
  changed: 'Verändert',
  dropped: 'Weggelassen',
  added: 'Hinzugefügt – nicht im Original',
  noAdded: 'Es wurden keine Fakten hinzugefügt, die das Original nicht enthält.',
  pickPerson: 'Welche Person meinen Sie?',
  personErrors: {
    not_found: 'Auf Wikidata wurde keine öffentliche Person mit diesem Namen gefunden.',
    not_public_voice: `Diese Person hat kein öffentliches Werk, das ${BRAND.name} simulieren kann. Privatpersonen werden nie simuliert.`,
    ambiguous: 'Mehrere öffentliche Personen tragen diesen Namen.',
    lookup_failed:
      'Wikidata war nicht erreichbar, um den Namen zu prüfen. Bitte gleich nochmals versuchen.',
    opted_out: 'Diese Person hat gebeten, nicht simuliert zu werden.',
  },
  restyle: {
    title: 'Neu schreiben',
    options: {
      sharper: 'Schärfer',
      calmer: 'Ruhiger',
      shorter: 'Kürzer',
      longer: 'Länger',
      another: 'Andere Fassung',
    },
    hint: 'Dieselben Positionen, ein anderer Ton oder eine andere Länge. Der neue Text bekommt eine eigene Seite und dieselbe Kennzeichnung.',
    from: 'Neu geschrieben aus einer früheren Fassung',
  },
  labels: {
    neutral: 'Neutrale Fassung, von KI aus denselben Fakten geschrieben',
    perspective: (premises) => `Von KI aus diesen Wertehaltungen geschrieben: ${premises}`,
    outlet: (name) =>
      `Simulation · nicht von ${name} geschrieben. Von KI aus den Fakten dieses Artikels verfasst.`,
    person: (name) =>
      `Simulation · nicht von ${name} geschrieben oder freigegeben. Von KI im Stil des öffentlichen Werks verfasst, aus den Fakten dieses Artikels.`,
    personHistoric: (name, died) =>
      `Simulation · ${name} starb ${died} und hat nichts davon geschrieben. Ein Gedankenexperiment, von KI aus dem Werk und den Fakten dieses Artikels verfasst.`,
    personSupplied: (name) =>
      `Simulation · nicht von ${name} geschrieben oder freigegeben. Außerhalb von ${BRAND.name} verfasst, von einer Leserin, einem Leser oder deren KI, und hier eingefügt.`,
    personApproved: (name, date) =>
      `Simulation · von ${name} am ${date} freigegeben. Von KI geschrieben, nicht von ${name}; ${name} hat sie gelesen und freigegeben.`,
    personChangedByHolder: (name) =>
      `Simulation · von ${name} geändert. Von KI neu geschrieben nach dem, was ${name} ändern wollte; noch nicht freigegeben.`,
    personOwn: (name) =>
      `Geschrieben von ${name}, dem dieses Profil gehört. Nicht von KI geschrieben.`,
    biaslens: `Antwort von ${BRAND.name}-KI`,
    letter: 'Entwurf eines Leserbriefs, von KI geschrieben',
    me: `Entwurf mit ${BRAND.name} geschrieben – vor dem Senden bearbeiten`,
  },
};

const fr: RewriteCopy = {
  requestFailed: 'La réécriture n’a pas pu être rédigée. Vérifiez votre connexion et réessayez.',
  stopWaiting: 'Arrêter d’attendre',
  stoppingHint: 'Arrêter d’attendre n’annule pas une réécriture déjà enregistrée sur le serveur.',
  optionsChanged:
    'La source ou les options ont changé pendant la rédaction. Vos choix sont conservés. Réessayez.',

  investigationLabel: 'Preuves d’une enquête (facultatif)',
  investigationHint:
    'Collez le lien d’une enquête enregistrée. La réécriture pourra citer ses résultats d’études liés, signalés [E1], [E2]…',
  omitted: 'Ce que l’original omet',
  evidence: (count) =>
    `Cite ${count} résultat${count === 1 ? '' : 's'} d’études liées ; chacun est signalé dans le texte.`,
  title: 'Atelier de réécriture',
  intro:
    'Les mêmes faits, racontés autrement — ou une réponse à l’article. Chaque résultat dit qui l’a écrit : une IA, à partir des faits de cet article.',
  formLabel: 'Quoi écrire',
  forms: { rewrite: 'Réécrire l’article', response: 'Écrire une réponse' },
  voiceLabel: 'Dans quelle voix',
  voices: {
    neutral: 'Neutre',
    perspective: 'À partir de valeurs',
    outlet: 'Comme un média',
    person: 'Comme une personnalité',
    biaslens: `${BRAND.name}`,
    letter: 'Courrier des lecteurs',
    me: 'Ma réponse',
  },
  lengthLabel: 'Longueur',
  lengths: { short: 'Court', full: 'Long' },
  axesLabel: 'Choisissez une ou deux prémisses de valeur',
  outletLabel: 'Média',
  personLabel: 'Personnalité publique',
  personPlaceholder: 'Nom complet, p. ex. un chroniqueur ou une politicienne',
  personHint:
    'Seulement des personnes ayant une œuvre publique (vérifié sur Wikidata). Le texte est marqué comme une simulation qu’elles n’ont pas écrite.',
  write: 'Écrire',
  writing: 'Rédaction…',
  original: 'Original',
  result: 'Réécriture',
  copy: 'Copier le texte',
  copied: 'Copié',
  onProfile: 'Conservé sur le profil, à côté des œuvres réelles',
  notes: {
    title: 'Pourquoi c’est écrit ainsi',
    hint: 'Touchez un passage marqué pour voir d’où vient la position.',
    basis: { assumed: 'Supposé', known: 'De ses prises de position', article: 'De l’article' },
    explain: {
      assumed: `Supposé par l’IA. À la connaissance de ${BRAND.name}, la personne ne l’a pas dit. Pourquoi c’est écrit :`,
      known: `Selon l’IA, c’est une position publique. ${BRAND.name} n’a pas vérifié la référence :`,
      article: 'L’article lui-même le lui attribue :',
    },
    close: 'Fermer',
    lookUp: 'Vérifier soi-même',
    openArticle: 'Ouvrir l’article',
    seeReading: 'Voir la lecture de l’article',
    askAi: 'Demander à l’IA',
    askQuestion: (quote) =>
      `Qu’est-ce qui, dans l’article, appuie ou contredit ceci : « ${quote} » ?`,
    askSend: 'Demander',
    asking: 'Lecture de l’article…',
    askNote:
      'La réponse s’appuie uniquement sur le texte de l’article, relu maintenant. Elle est écrite par une IA et peut se tromper ; vérifiez le passage cité.',
    askFrom: 'Passage de l’article',
    change: 'Pas son avis ? Modifier',
    changeLabel: 'Que défendrait-elle à la place ?',
    changePlaceholder: 'En une phrase : la position qu’elle prendrait ici',
    changeSubmit: 'Réécrire avec ce changement',
    corrected: 'Réécrit après qu’un lecteur a modifié une position supposée.',
    missing:
      'Les marques n’ont pas pu être faites pour ce texte : rien n’indique quelles positions viennent de l’article ou de son œuvre, ou sont supposées. Tout ce qui dépasse les faits de l’article n’est pas vérifié.',
    none: 'Aucune position de ce texte n’a pu être rattachée. À lire comme supposé d’un bout à l’autre.',
    allAssumed:
      'Toutes les positions marquées ici sont supposées. Rien dans ce texte ne s’appuie sur l’article ni sur son œuvre publique : à lire comme une conjecture.',
  },
  by: {
    aiName: (name) => `${name} (IA)`,
    wrote: (author, voice) => `Demandé par ${author}. Écrit par une IA dans la voix de ${voice}.`,
    brought: (author, voice) =>
      `Apporté par ${author} : écrit hors de ${BRAND.name}, par cette personne ou son IA, dans la voix de ${voice}.`,
    anonymous: 'Demandé par une personne non connectée.',
    yours: (author) => `Publié avec votre nom : ${author}.`,
    signIn: 'Vous n’êtes pas connecté : ceci est publié sans votre nom.',
    signInLink: 'Se connecter pour signer ce que vous faites',
    ask: (name) => `Écrire la réponse de ${name} (IA)`,
    asking: 'Rédaction…',
    queued: (ahead) =>
      ahead > 0 ? `Dans la file, ${ahead} avant vous…` : 'Prochain dans la file…',
    running: 'En cours de rédaction. Cela prend jusqu’à une minute…',
  },
  shareText: (title, name, article) =>
    `« ${title} » : comment ${name} pourrait répondre à « ${article} ». Une simulation par IA, non écrite par ${name}.`,
  ownApp: {
    summary: 'L’écrire dans votre propre app d’IA, ou vous-même',
    intro: `Vous payez déjà ChatGPT, Claude ou un autre assistant ? Emportez le prompt de ${BRAND.name} et rapportez la réponse. Ou écrivez-la à la main. ${BRAND.name} la met en forme, la vérifie, indique d’où vient chaque position et la publie sous l’étiquette de simulation.`,
    step1: '1. Copier le prompt',
    copyPrompt: 'Copier le prompt',
    copied: 'Copié. Collez-le dans votre app d’IA.',
    openIn: (app) => `Ouvrir ${app}`,
    step2: '2. Coller la réponse, ou l’écrire vous-même',
    pasteLabel: 'La réponse',
    pastePlaceholder: 'Collez ce que votre app d’IA a écrit, ou écrivez ici',
    step3: '3. Publier',
    publish: 'Mettre en forme, vérifier et publier',
    checking: 'Vérification…',
    refused: 'Impossible de le publier tel quel. Modifiez ces passages et réessayez :',
    supplied: `Écrit hors de ${BRAND.name} et collé ici ; vérifié avant publication.`,
  },
  model: {
    free: 'Écrit par un modèle d’IA gratuit. Un modèle plus fort ressemble bien plus à la personne.',
    own: (label) => `Écrit par votre propre modèle (${label}).`,
    add: 'Utiliser votre propre modèle',
    change: 'Modifier',
    wrote: (model) => `Modèle : ${model}.`,
    weak: 'Un modèle gratuit : il répond aux points, mais ressemble rarement à la personne.',
    writtenBy: 'Écrit par le modèle d’IA',
    about:
      'Un modèle gratuit, pas le plus fort : il répond aux points, mais ressemble rarement à la personne.',
    stronger: 'Comment utiliser un modèle plus fort',
  },
  others: {
    title: 'Qui d’autre pourrait répondre ?',
    hint: 'Noms suggérés par l’IA à partir de l’article. La description de chaque personne vient de Wikidata. Chaque réponse est une simulation étiquetée.',
    mentioned: 'cité dans l’article',
    outside: 'absent de l’article',
    historic: 'une voix de l’histoire',
    ask: (name) => `Écrire la réponse de ${name}`,
  },
  send: 'Envoyer avec une réponse',
  again: 'Une autre version',
  facts: (kept, total) => `${kept} faits sur ${total} de l’original conservés.`,
  changed: 'Modifiés',
  dropped: 'Omis',
  added: 'Ajoutés — absents de l’original',
  noAdded: 'Aucun fait absent de l’original n’a été ajouté.',
  pickPerson: 'De qui parlez-vous ?',
  personErrors: {
    not_found: 'Aucune personnalité publique de ce nom n’a été trouvée sur Wikidata.',
    not_public_voice: `Cette personne n’a pas d’œuvre publique que ${BRAND.name} puisse simuler. Les particuliers ne sont jamais simulés.`,
    ambiguous: 'Plusieurs personnalités portent ce nom.',
    lookup_failed:
      'Wikidata n’a pas pu être joint pour vérifier le nom. Réessayez dans un instant.',
    opted_out: 'Cette personne a demandé à ne pas être simulée.',
  },
  restyle: {
    title: 'Réécrire',
    options: {
      sharper: 'Plus incisif',
      calmer: 'Plus posé',
      shorter: 'Plus court',
      longer: 'Plus long',
      another: 'Autre version',
    },
    hint: 'Les mêmes positions, un autre ton ou une autre longueur. Le nouveau texte a sa propre page et la même étiquette.',
    from: 'Réécrit à partir d’une version antérieure',
  },
  labels: {
    neutral: 'Version neutre, écrite par une IA à partir des mêmes faits',
    perspective: (premises) => `Écrit par une IA à partir de ces prémisses : ${premises}`,
    outlet: (name) =>
      `Simulation · non écrit par ${name}. Rédigé par une IA à partir des faits de cet article.`,
    person: (name) =>
      `Simulation · ni écrit ni approuvé par ${name}. Rédigé par une IA dans le style de son œuvre publique, à partir des faits de cet article.`,
    personHistoric: (name, died) =>
      `Simulation · ${name} est mort·e en ${died} et n’a rien écrit de ceci. Une expérience de pensée rédigée par une IA à partir de son œuvre et des faits de cet article.`,
    personSupplied: (name) =>
      `Simulation · ni écrit ni approuvé par ${name}. Rédigé hors de ${BRAND.name}, par un lecteur ou son IA, et collé ici.`,
    personApproved: (name, date) =>
      `Simulation · approuvée par ${name} le ${date}. Rédigée par une IA, pas par ${name} ; ${name} l’a lue et approuvée.`,
    personChangedByHolder: (name) =>
      `Simulation · modifiée par ${name}. Réécrite par une IA d’après ce que ${name} a demandé de changer ; pas encore approuvée.`,
    personOwn: (name) => `Écrit par ${name}, titulaire de ce profil. Non rédigé par une IA.`,
    biaslens: `Réponse rédigée par l’IA de ${BRAND.name}`,
    letter: 'Projet de courrier des lecteurs, rédigé par une IA',
    me: `Brouillon rédigé avec ${BRAND.name} — à relire avant envoi`,
  },
};

/** Swiss Standard German: the German table respelled (ss, «»), never a second translation. */
function swiss(copy: RewriteCopy): RewriteCopy {
  return spellTree(copy, (text) => localizeSpelling(text, 'de-CH'));
}

const COPY: Record<OutputLanguage, RewriteCopy> = { en, de, 'de-CH': swiss(de), fr };

export function rewriteCopy(language: OutputLanguage): RewriteCopy {
  return COPY[language];
}
