import Link from 'next/link';
import { HeroSection } from '@bitbaum/sitekit/react';

import { BRAND } from '@/lib/config/brand';
import { OUTPUT_LANGUAGES } from '@/lib/config/languages';
import { siteCopy } from '@/lib/config/site-copy';
import { zurichTime } from '@/lib/format-time';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { loadFeatured } from '@/lib/investigations/featured';
import { loadWire } from '@/lib/wire/load';

import { ExamineForm } from './_components/examine/ExamineForm';
import { ExamineLink } from './_components/examine/ExamineLink';
import { ReportLanguageChoice } from './_components/examine/ReportLanguageChoice';
import styles from './today.module.css';

export const dynamic = 'force-dynamic';

/** Headlines shown at once; the rest wait one tap away. */
const FIRST_HEADLINES = 6;

/**
 * One screen, one action: paste a link and Examine. Under it, what a reading
 * shows in three words each, today's headlines (each one tap from its
 * examination) and one worked investigation, in the reader's language.
 */
export default async function Today() {
  const locale = await uiLocale();
  const copy = siteCopy(locale).home;
  const [featured, wire] = await Promise.all([loadFeatured(), loadWire()]);
  const lead = featured[0];
  const today = new Intl.DateTimeFormat(OUTPUT_LANGUAGES[locale].html, {
    timeZone: 'Europe/Zurich',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  const first = wire.items.slice(0, FIRST_HEADLINES);
  const more = wire.items.slice(FIRST_HEADLINES);
  const writeAbout = (item: { link: string; title: string; source: string }) =>
    `/write?about=${encodeURIComponent(item.link)}&title=${encodeURIComponent(item.title)}&source=${encodeURIComponent(item.source)}`;
  const headline = (item: (typeof wire.items)[number]) => (
    <li key={item.link} className={styles.headline}>
      <p className={styles.source}>
        {item.source}
        {item.published && (
          <span> · {zurichTime(item.published, OUTPUT_LANGUAGES[locale].html)}</span>
        )}
      </p>
      <a className={styles.headlineTitle} href={item.link} rel="noreferrer">
        {item.title}
      </a>
      <p className={styles.headlineActions}>
        <ExamineLink url={item.link} label={copy.examineIt} />
        <Link className={styles.quiet} href={writeAbout(item)}>
          {copy.writeAbout}
        </Link>
      </p>
    </li>
  );

  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <section className={styles.hero} aria-label={copy.statement}>
        <HeroSection
          appearance="application"
          section={{
            kind: 'hero',
            statement: copy.statement,
            lead: [copy.lead],
          }}
        />
        {/* A plain GET form before scripts load (and from any share sheet); then it opens the examination at once. */}
        <ExamineForm
          action="/analyze"
          className={styles.examine}
          rowClassName={styles.examineRow}
          label={copy.linkLabel}
          placeholder={copy.placeholder}
          button={copy.examine}
        >
          <p className={styles.alternative}>
            <Link href="/analyze#paste">{copy.alternative} →</Link>
            <ReportLanguageChoice
              label={siteCopy(locale).examine.reportLanguage}
              fallback={locale}
              className={styles.reportLanguage}
            />
          </p>
          <p className={styles.promise}>{copy.promise}</p>
        </ExamineForm>
        <ol className={styles.steps} aria-label={copy.stepsLabel}>
          <li>
            <strong>{copy.steps.who}</strong>
            <span>{copy.steps.whoText}</span>
          </li>
          <li>
            <strong>{copy.steps.rests}</strong>
            <span>{copy.steps.restsText}</span>
          </li>
          <li>
            <strong>{copy.steps.missing}</strong>
            <span>{copy.steps.missingText}</span>
          </li>
        </ol>
      </section>

      <section className={styles.headlines} aria-labelledby="headlines-heading">
        <header className={styles.sectionHead}>
          <h2 id="headlines-heading">{copy.headlines}</h2>
          <p className={styles.date}>{today}</p>
        </header>
        <p className={styles.note}>{copy.headlinesNote}</p>
        {wire.items.length === 0 ? (
          <p className={styles.note}>{copy.noWire}</p>
        ) : (
          <>
            <ol className={styles.list}>{first.map(headline)}</ol>
            {more.length > 0 && (
              <details className={styles.more}>
                <summary>
                  {copy.headlines} · +{more.length}
                </summary>
                <ol className={styles.list}>{more.map(headline)}</ol>
              </details>
            )}
          </>
        )}
      </section>

      {lead && (
        <section className={styles.investigation} aria-labelledby="investigation-heading">
          <p className={styles.kicker}>{copy.investigation}</p>
          <h2 id="investigation-heading">
            <Link href={lead.href}>{lead.investigation.question}</Link>
          </h2>
          <p className={styles.note}>
            {lead.investigation.article.publication ?? BRAND.name}: “
            {lead.investigation.article.title}”
          </p>
          <Link className="bb-button bb-button--secondary" href={lead.href}>
            {copy.investigationOpen}
          </Link>
        </section>
      )}
    </main>
  );
}
