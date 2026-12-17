import type en from '../../../messages/en.json';
import type { OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

export type ArticleEndingCopy = { [K in keyof (typeof en)['articleEnding']]: string };

/** The article ending's words and the author's "End with" step (FEATURE_ARTICLE_ACTIONS). */
export const articleEndingCopy = cached((language: OutputLanguage): ArticleEndingCopy =>
  copyFrom<ArticleEndingCopy>(language, 'articleEnding'),
);
