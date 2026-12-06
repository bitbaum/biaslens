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
    today: string;
    examine: string;
    voices: string;
    write: string;
    desk: string;
    signIn: string;
    skip: string;
    main: string;
    menu: string;
  };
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
  beta: string;
  tagline: string;
  footer: {
    note: string;
    group: string;
    examine: string;
    method: string;
    about: string;
    journal: string;
    privacy: string;
    terms: string;
    source: string;
    beta: string;
  };
  home: {
    statement: string;
    lead: string;
    linkLabel: string;
    placeholder: string;
    examine: string;
    alternative: string;
    promise: string;
    stepsLabel: string;
    steps: Record<'who' | 'whoText' | 'rests' | 'restsText' | 'missing' | 'missingText', string>;
    headlines: string;
    headlinesNote: string;
    examineIt: string;
    writeAbout: string;
    noWire: string;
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
