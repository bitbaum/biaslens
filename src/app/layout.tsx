import { SiteHeader, SiteTabs } from './_components/Chrome';
import { SiteFooter } from './_components/Footer';
import { PreferencesApplier } from './_components/Preferences';
import type { Metadata } from 'next';

import { BRAND } from '@/lib/config/brand';
import { OUTPUT_LANGUAGES } from '@/lib/config/languages';
import { uiLocale } from '@/lib/i18n/ui-locale';
import '@bitbaum/design-tokens/tokens.css';
import './globals.css';
// Opt-in shared geometry comes after the app reset; local CSS modules own the brand.
import '@bitbaum/design-tokens/composition.css';
import '@bitbaum/sitekit/styles.css';
import '@bitbaum/langkit/styles.css';
import '@bitbaum/bip-kit/styles.css';
import '@bitbaum/accountkit/styles.css';
import '@bitbaum/adminkit/styles.css';
import '@bitbaum/chatkit/styles.css';
// Package defaults load first; the product theme is the final role producer.
import './theme.css';
import './blog/journal.css';

export const metadata: Metadata = {
  ...(BRAND.siteOrigin ? { metadataBase: new URL(BRAND.siteOrigin) } : {}),
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  openGraph: {
    siteName: BRAND.name,
    title: BRAND.name,
    description: 'Explore questions. Inspect evidence. Challenge explanations.',
    type: 'website',
  },
  robots: { index: !!BRAND.siteOrigin, follow: !!BRAND.siteOrigin },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The chrome speaks the reader's language; a report keeps its own (see site-copy.ts).
  const locale = await uiLocale();
  return (
    <html lang={OUTPUT_LANGUAGES[locale].html}>
      <body>
        <SiteHeader locale={locale} />
        {children}
        <SiteFooter locale={locale} />
        <SiteTabs locale={locale} />
        <PreferencesApplier />
      </body>
    </html>
  );
}
