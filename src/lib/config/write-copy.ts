import type en from '../../../messages/en.json';
import { copyFrom } from './copy';
import type { OutputLanguage } from './languages';

type Raw = { [K in keyof (typeof en)['write']]: string };

/** The writing screen's words; the sentences that take a value are functions (messages/_args.json). */
export type WriteCopy = Omit<
  Raw,
  'publishedNote' | 'confirmPublish' | 'minutes' | 'restored' | 'chipSources' | 'photoFound'
> & {
  publishedNote: (name: string) => string;
  confirmPublish: (title: string, name: string) => string;
  minutes: (count: number) => string;
  restored: (time: string) => string;
  chipSources: (count: number) => string;
  photoFound: (count: number) => string;
};

export function writeCopy(language: OutputLanguage): WriteCopy {
  return copyFrom<WriteCopy>(language, 'write');
}
