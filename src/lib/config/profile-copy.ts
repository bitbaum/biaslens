/** Words of the profile sheet, in the report's language. */
import type { ProfileProperty } from '@/lib/entities/profile';

import type { OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

export interface ProfileCopy {
  open: (name: string) => string;
  loading: string;
  intro: string;
  properties: Record<ProfileProperty, string>;
  ownedVia: string;
  fromWikipedia: string;
  source: string;
  wikidata: string;
  fullProfile: string;
  notFound: string;
  ambiguous: string;
  failed: string;
  wrong: string;
  close: string;
  retry: string;
}

/** The words, in `messages/*.json` under `profile`; see `copy.ts`. */
export const profileCopy: (language: OutputLanguage) => ProfileCopy = cached((language) =>
  copyFrom<ProfileCopy>(language, 'profile'),
);
