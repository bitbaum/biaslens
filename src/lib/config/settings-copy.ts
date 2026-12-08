import type en from '../../../messages/en.json';
import { copyFrom } from './copy';
import type { OutputLanguage } from './languages';

type Raw = { [K in keyof (typeof en)['settings']]: string };

/** The settings page's words; the sentences that take a value are functions (messages/_args.json). */
export type SettingsCopy = Omit<
  Raw,
  'ownUsing' | 'getKey' | 'keyKept' | 'deviceNote' | 'removeItem'
> & {
  ownUsing: (model: string, hint: string) => string;
  getKey: (vendor: string) => string;
  keyKept: (vendor: string) => string;
  deviceNote: (count: number) => string;
  removeItem: (item: string) => string;
};

export function settingsCopy(language: OutputLanguage): SettingsCopy {
  return copyFrom<SettingsCopy>(language, 'settings');
}
