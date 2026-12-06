import type en from '../../../messages/en.json';
import { copyFrom } from './copy';
import type { OutputLanguage } from './languages';

/** Every text of a page namespace as a string, before the sentences that take values are typed below. */
type Texts<T> = { [K in keyof T]: T[K] extends string ? string : Texts<T[K]> };
type Raw = Texts<(typeof en)['pages']>;
type Count = (count: number) => string;

/** The words of the public pages (About, Method, Numbers, Models, Journal, Tools, 404). */
export type PagesCopy = Omit<Raw, 'about' | 'method' | 'numbers' | 'models' | 'journal'> & {
  about: Omit<Raw['about'], 'write'> & { write: (contact: string) => string };
  method: Omit<Raw['method'], 'eyebrow' | 'catalogueIntro' | 'measures'> & {
    eyebrow: (version: string) => string;
    catalogueIntro: Count;
    measures: Omit<Raw['method']['measures'], 'oneSidedText'> & {
      oneSidedText: (min: number, share: number) => string;
    };
  };
  numbers: Omit<Raw['numbers'], 'capacityLine' | 'cooling'> & {
    capacityLine: (available: number, total: number) => string;
    cooling: (time: string) => string;
  };
  models: Omit<Raw['models'], 'freeNow' | 'fallback'> & {
    freeNow: (available: number, total: number) => string;
    fallback: (date: string) => string;
  };
  journal: Omit<Raw['journal'], 'minutes'> & { minutes: Count };
};

export function pagesCopy(language: OutputLanguage): PagesCopy {
  return copyFrom<PagesCopy>(language, 'pages');
}
