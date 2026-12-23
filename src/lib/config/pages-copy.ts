import type en from '../../../messages/en.json';
import { copyFrom } from './copy';
import type { OutputLanguage } from './languages';

/** Every text of a page namespace as a string, before the sentences that take values are typed below. */
type Texts<T> = { [K in keyof T]: T[K] extends string ? string : Texts<T[K]> };
type Raw = Texts<(typeof en)['pages']>;
type Count = (count: number) => string;

/** The words of the public pages (About, Vision, Status, Open, Method, Numbers, Models, Journal, Tools, 404). */
export type PagesCopy = Omit<
  Raw,
  'about' | 'open' | 'status' | 'method' | 'numbers' | 'models' | 'journal'
> & {
  about: Omit<Raw['about'], 'write'> & { write: (contact: string) => string };
  open: Omit<Raw['open'], 'write'> & { write: (contact: string) => string };
  status: Omit<Raw['status'], 'commit'> & { commit: (commit: string) => string };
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
  models: Omit<Raw['models'], 'freeNow' | 'fallback' | 'detail'> & {
    freeNow: (available: number, total: number) => string;
    fallback: (date: string) => string;
    detail: Omit<Raw['models']['detail'], 'metaTitle' | 'metaDescription' | 'dek' | 'readFrom'> & {
      metaTitle: (name: string, developer: string) => string;
      metaDescription: (name: string) => string;
      dek: (developer: string) => string;
      readFrom: (date: string) => string;
    };
  };
  journal: Omit<Raw['journal'], 'minutes' | 'seriesPart' | 'originallyOnOrangeCat'> & {
    minutes: Count;
    seriesPart: Count;
    originallyOnOrangeCat: (url: string) => string;
  };
};

export function pagesCopy(language: OutputLanguage): PagesCopy {
  return copyFrom<PagesCopy>(language, 'pages');
}
