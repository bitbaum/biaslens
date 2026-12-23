import type en from '../../../messages/en.json';
import type { OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

type Raw = { [K in keyof (typeof en)['author']]: string };

type Functions =
  | 'pieces'
  | 'since'
  | 'emptyVisitor'
  | 'minutes'
  | 'portraitAlt'
  | 'metaDescription'
  | 'handleHint';

/** Author profiles' words (FEATURE_AUTHOR_PROFILE); sentences that take a value are functions (messages/_args.json). */
export type AuthorCopy = Omit<Raw, Functions> & {
  pieces: (count: number) => string;
  since: (date: string) => string;
  emptyVisitor: (name: string) => string;
  minutes: (count: number) => string;
  portraitAlt: (name: string) => string;
  metaDescription: (name: string) => string;
  handleHint: (path: string) => string;
};

export const authorCopy = cached((language: OutputLanguage): AuthorCopy =>
  copyFrom<AuthorCopy>(language, 'author'),
);
