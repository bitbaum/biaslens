import { rememberLocale } from '@bitbaum/langkit';

import { LANGUAGE_COOKIE, SITE_LANGUAGES } from '@/lib/i18n/ui-locale';

export const dynamic = 'force-dynamic';

/** GET /api/locale?to=de&next=/about → back to the page, in that language (langkit's route). */
export const GET = (request: Request) =>
  rememberLocale(SITE_LANGUAGES, request, { name: LANGUAGE_COOKIE });
