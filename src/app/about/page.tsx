import type { Metadata } from 'next';
import Link from 'next/link';

import { BRAND } from '@/lib/config/brand';
import { pagesCopy } from '@/lib/config/pages-copy';
import { siteCopy } from '@/lib/config/site-copy';
import { PHOTO_IDS, photo } from '@/lib/content/photos';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EditorialHead, Numbered, NextStep } from '../_components/editorial/Editorial';
import styles from './about.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).about;
  return { title: copy.title, description: copy.dek };
}

/** What the product is and is not, what it costs, who to write to, and where its pictures come from. */
export default async function About() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).about;
  const site = siteCopy(locale);
  const contact = BRAND.contact;
  const teamMail = `mailto:${contact}?subject=${encodeURIComponent(copy.mailSubject)}`;
  const doing = [
    [copy.do.examine, copy.do.examineText],
    [copy.do.hear, copy.do.hearText],
    [copy.do.who, copy.do.whoText],
    [copy.do.answer, copy.do.answerText],
  ] as const;
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <EditorialHead
        locale={locale}
        eyebrow={copy.eyebrow}
        title={copy.title}
        dek={copy.dek}
        picture="newspaperReader"
      />

      <Numbered n={1} id="what" title={copy.doTitle}>
        <dl className={styles.doing}>
          {doing.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Numbered>

      <Numbered n={2} id="not" title={copy.notTitle}>
        <p>{copy.notText}</p>
        <p>
          <Link href="/methodology">{copy.notLink} →</Link>
        </p>
      </Numbered>

      <Numbered n={3} id="cost" title={copy.costTitle}>
        <p>{copy.costText}</p>
        <p>
          <Link href="/settings#own-model">{copy.costLink} →</Link>
        </p>
      </Numbered>

      <Numbered n={4} id="teams" title={copy.teamsTitle}>
        <p>{copy.teamsText}</p>
        <p>
          <a href={teamMail}>{copy.write(contact)}</a>
        </p>
      </Numbered>

      <Numbered n={5} id="open" title={copy.openTitle}>
        <p>{copy.openText}</p>
        <ul className={styles.inline}>
          <li>
            <Link href="/methodology">{site.footer.methodology}</Link>
          </li>
          <li>
            <Link href="/numbers">{site.footer.numbers}</Link>
          </li>
          <li>
            <Link href="/vision">{site.footer.vision}</Link>
          </li>
          <li>
            <Link href="/status">{site.footer.status}</Link>
          </li>
          <li>
            <Link href="/open">{site.footer.open}</Link>
          </li>
          <li>
            <Link href="/roadmap">{site.footer.roadmap}</Link>
          </li>
          <li>
            <Link href="/changelog">{site.footer.changelog}</Link>
          </li>
          <li>
            <Link href="/privacy">{site.footer.privacy}</Link>
          </li>
        </ul>
      </Numbered>

      <Numbered n={6} id="credits" title={copy.creditsTitle}>
        <p>{copy.creditsText}</p>
        <ul className={styles.credits}>
          {PHOTO_IDS.map((id) => {
            const p = photo(id);
            return (
              <li key={id}>
                <a href={p.source}>{site.credit(p.title, p.author, p.year, p.license)}</a>
              </li>
            );
          })}
        </ul>
      </Numbered>

      <NextStep href="/" label={copy.next} />
    </main>
  );
}
