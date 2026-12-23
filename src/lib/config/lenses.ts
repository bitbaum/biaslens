/**
 * Extra AI lenses a reader can put on a reading: a stated way of looking,
 * never a political label in BiasLens's own voice. Shown only when
 * FEATURE_AI_LENSES is on. Add a row here to add a lens later.
 */
import type { OutputLanguage } from './languages';
import { localized, type Perspective } from './perspectives';

export const AI_LENSES = [
  {
    id: 'sceptic',
    label: {
      en: 'The sceptic',
      de: 'Die Skeptikerin',
      fr: 'Le sceptique',
      ru: 'Скептик',
    },
    premise: {
      en: 'A claim stands only as far as the article itself shows it; what is missing stays missing.',
      de: 'Eine Behauptung gilt nur so weit, wie der Artikel sie selbst zeigt; was fehlt, bleibt fehlend.',
      fr: 'Une affirmation ne tient que dans la mesure où l’article la montre; ce qui manque reste manquant.',
      ru: 'Утверждение держится лишь настолько, насколько его показывает сам текст; чего нет, того нет.',
    },
  },
  {
    id: 'numbers',
    label: {
      en: 'The numbers editor',
      de: 'Die Zahlenredaktion',
      fr: 'La rédaction des chiffres',
      ru: 'Редактор цифр',
    },
    premise: {
      en: 'Every figure needs a source, a unit and a comparison; a number without those is not yet evidence.',
      de: 'Jede Zahl braucht eine Quelle, eine Einheit und einen Vergleich; ohne das ist sie noch kein Beleg.',
      fr: 'Chaque chiffre a besoin d’une source, d’une unité et d’une comparaison; sans cela ce n’est pas encore une preuve.',
      ru: 'Каждой цифре нужны источник, единица и сравнение; без этого это ещё не доказательство.',
    },
  },
  {
    id: 'omitted',
    label: {
      en: 'The omitted voice',
      de: 'Die fehlende Stimme',
      fr: 'La voix absente',
      ru: 'Неуслышанный голос',
    },
    premise: {
      en: 'Ask who is affected and not quoted, and what they would need to say for the argument to hold.',
      de: 'Fragen, wer betroffen und nicht zitiert ist, und was diese Seite sagen müsste, damit das Argument trägt.',
      fr: 'Demander qui est concerné sans être cité, et ce que cette partie devrait dire pour que l’argument tienne.',
      ru: 'Спросить, кого это касается, но кого не цитируют, и что им нужно было бы сказать, чтобы довод устоял.',
    },
  },
  {
    id: 'night-editor',
    label: {
      en: 'The night editor',
      de: 'Die Nachtredaktion',
      fr: 'La rédaction de nuit',
      ru: 'Ночной редактор',
    },
    premise: {
      en: 'Read the headline against the body: what the first line promises, and what the text actually supports.',
      de: 'Die Überschrift gegen den Text lesen: was die erste Zeile verspricht und was der Text wirklich trägt.',
      fr: 'Lire le titre contre le texte: ce que la première ligne promet, et ce que le texte soutient vraiment.',
      ru: 'Сверить заголовок с текстом: что обещает первая строка и что текст действительно подтверждает.',
    },
  },
  {
    id: 'local-reader',
    label: {
      en: 'The local reader',
      de: 'Die Leserin vor Ort',
      fr: 'Le lecteur du lieu',
      ru: 'Местный читатель',
    },
    premise: {
      en: 'Ask what this story changes for a person in the place it names, using only what the article reports.',
      de: 'Fragen, was diese Geschichte für einen Menschen am genannten Ort ändert, nur mit dem, was der Artikel berichtet.',
      fr: 'Demander ce que ce récit change pour une personne du lieu nommé, uniquement avec ce que l’article rapporte.',
      ru: 'Спросить, что эта история меняет для человека в названном месте, опираясь только на то, что сообщает статья.',
    },
  },
] as const satisfies readonly Perspective[];

export type AiLensId = (typeof AI_LENSES)[number]['id'];

export function aiLens(id: string): Perspective | undefined {
  return AI_LENSES.find((item) => item.id === id);
}

export function lensLabel(id: AiLensId, language: OutputLanguage): string {
  const lens = aiLens(id);
  return lens ? localized(lens.label, language) : id;
}
