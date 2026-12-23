import type { Metadata } from 'next';
import Link from 'next/link';

import { BRAND } from '@/lib/config/brand';
import { pagesCopy } from '@/lib/config/pages-copy';
import { PROJECT_LINKS, ROUTES } from '@/lib/config/routes';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EditorialHead, NextStep, Numbered } from '../_components/editorial/Editorial';
import styles from '../_components/editorial/record.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).open;
  return { title: copy.title, description: copy.dek };
}

/** Open code, decisions made in the open, and open by default. */
export default async function OpenPage() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).open;
  const contact = BRAND.contact;
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <EditorialHead locale={locale} eyebrow={copy.eyebrow} title={copy.title} dek={copy.dek} />

      <Numbered n={1} id="code" title={copy.codeTitle}>
        <p>{copy.codeText}</p>
        <p>
          <a href={PROJECT_LINKS.repo}>{copy.codeLink}</a>
        </p>
      </Numbered>

      <Numbered n={2} id="decisions" title={copy.decisionsTitle}>
        <p>{copy.decisionsText}</p>
        <ul className={styles.inline}>
          <li>
            <Link href={ROUTES.changelog}>{copy.changelogLink}</Link>
          </li>
          <li>
            <Link href={ROUTES.roadmap}>{copy.roadmapLink}</Link>
          </li>
          <li>
            <Link href={ROUTES.status}>{copy.statusLink}</Link>
          </li>
          <li>
            <a href={PROJECT_LINKS.changesRepo}>{copy.changesLink}</a>
          </li>
        </ul>
      </Numbered>

      <Numbered n={3} id="default" title={copy.defaultTitle}>
        <p>{copy.defaultText}</p>
      </Numbered>

      <Numbered n={4} id="contact" title={copy.contactTitle}>
        <p>{copy.contactText}</p>
        <p>
          <a href={`mailto:${contact}`}>{copy.write(contact)}</a>
        </p>
      </Numbered>

      <NextStep href={ROUTES.status} label={copy.next} />
    </main>
  );
}
