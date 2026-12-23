/**
 * The words of the site around a report: header, tab bar, footer, the home
 * page and the examination form. They follow the reader's own language (the
 * browser's), while a report follows the language chosen for it, so a German
 * reader can ask for an English report and see German chrome around English
 * findings, never a mix inside either.
 */
import type { OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

export interface SiteCopy {
  nav: {
    home: string;
    examine: string;
    voices: string;
    write: string;
    desk: string;
    method: string;
    journal: string;
    signIn: string;
    skip: string;
    main: string;
    menu: string;
  };
  lang: Record<'label' | 'en' | 'de' | 'fr' | 'englishOnly', string>;
  credit: (title: string, author: string, year: string, license: string) => string;
  photos: Record<
    'pressRoom' | 'linotype' | 'readingRoom' | 'subscribers' | 'newspaperReader' | 'monkBySea',
    string
  >;
  account: {
    write: string;
    desk: string;
    settings: string;
    notebook: string;
    signOut: string;
    signingOut: string;
    signOutFailed: string;
    menu: string;
    trigger: (name: string) => string;
  };
  tagline: string;
  footer: {
    note: string;
    product: string;
    methodGroup: string;
    project: string;
    examine: string;
    voices: string;
    write: string;
    desk: string;
    how: string;
    methodology: string;
    whitepaper: string;
    numbers: string;
    models: string;
    about: string;
    journal: string;
    vision: string;
    status: string;
    open: string;
    roadmap: string;
    changelog: string;
    tools: string;
    privacy: string;
    terms: string;
    source: string;
    betaLine: string;
  };
  home: {
    statement: string;
    lead: string;
    eyebrow: string;
    linkLabel: string;
    placeholder: string;
    examine: string;
    alternative: string;
    promise: string;
    today: string;
    todayNote: string;
    forYou: string;
    forYouNote: string;
    editionsLabel: string;
    editionAll: string;
    more: (count: number) => string;
    minutesAgo: (count: number) => string;
    hoursAgo: (count: number) => string;
    examineIt: string;
    writeAbout: string;
    original: string;
    continueReading: string;
    noWire: string;
    featuresTitle: string;
    features: {
      voices: { title: string; text: (tag: string) => string; link: string };
    } & Record<'write' | 'investigations' | 'desk', { title: string; text: string; link: string }>;
    investigation: string;
    investigationOpen: string;
  };
  examine: {
    eyebrow: string;
    statement: string;
    lead: string;
    formLabel: string;
    chooseFormat: string;
    modes: Record<'url' | 'text' | 'pdf', string>;
    tryExample: string;
    reportLanguage: string;
    reportLanguageHint: string;
    pdfLabel: string;
    pdfHint: string;
    urlLabel: string;
    urlOptional: string;
    urlPlaceholder: string;
    textLabel: string;
    textPlaceholder: string;
    charCount: (count: string) => string;
    submit: string;
    examining: string;
    aiHint: string;
    stages: Record<
      'queued' | 'readingSource' | 'reading' | 'assessing' | 'checking' | 'pdf',
      string
    >;
    usually: string;
    stop: string;
    unavailable: string;
    pasteInstead: string;
    pdfRead: (name: string, pages: number, truncated: string | null) => string;
    pdfFailed: string;
    pdfUpload: string;
    another: string;
    about: Record<
      | 'title'
      | 'who'
      | 'whoText'
      | 'marked'
      | 'markedText'
      | 'numbers'
      | 'numbersText'
      | 'note'
      | 'how',
      string
    >;
  };
}

export const siteCopy = cached((language: OutputLanguage) => copyFrom<SiteCopy>(language, 'site'));
