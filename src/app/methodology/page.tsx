import type { Metadata } from 'next';

import { ONE_SIDED } from '@/lib/analysis/metrics';
import { REPORT_PROMPT_VERSION } from '@/lib/analysis/prompts';
import { pagesCopy } from '@/lib/config/pages-copy';
import { PROJECT_LINKS } from '@/lib/config/routes';
import { SYSTEM_FORBIDDEN_LABELS } from '@/lib/config/vocabulary';
import { METHOD_VERSION } from '@/lib/domain/epistemic-graph';
import { TECHNIQUES, techniqueName, techniqueShort } from '@/lib/domain/techniques';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EditorialHead, Numbered, NextStep } from '../_components/editorial/Editorial';
import styles from './methodology.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).method;
  return { title: copy.title, description: copy.dek };
}

/**
 * The method, in three layers: the 60-second version, how a reading is made
 * (rendered from the config the pipeline runs on, so it cannot drift), and the
 * catalogue. The rules the model receives are shown exactly, in English, in a
 * fold: they are the prompt text, and a translation would not be what runs.
 */
export default async function MethodologyPage() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).method;
  const quick = [
    [copy.quick.one, copy.quick.oneText],
    [copy.quick.two, copy.quick.twoText],
    [copy.quick.three, copy.quick.threeText],
  ] as const;
  const read = [
    [copy.read.one, copy.read.oneText],
    [copy.read.two, copy.read.twoText],
    [copy.read.three, copy.read.threeText],
  ] as const;
  const m = copy.measures;
  const measures = [
    [m.voices, m.voicesText],
    [m.oneSided, m.oneSidedText(ONE_SIDED.minKnown, Math.round(ONE_SIDED.share * 100))],
    [m.quoted, m.quotedText],
    [m.unsourced, m.unsourcedText],
    [m.sameSource, m.sameSourceText],
    [m.polls, m.pollsText],
  ] as const;
  const s = copy.steps;
  const steps = [
    [s.capture, s.captureText],
    [s.decompose, s.decomposeText],
    [s.test, s.testText],
    [s.attribute, s.attributeText],
    [s.compare, s.compareText],
    [s.challenge, s.challengeText],
  ] as const;
  const p = copy.principles;

  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <EditorialHead
        locale={locale}
        eyebrow={copy.eyebrow(METHOD_VERSION)}
        title={copy.title}
        dek={copy.dek}
        picture="linotype"
      >
        <p className={styles.caveat}>{copy.caveat}</p>
      </EditorialHead>

      <section className={styles.quick} id="in-60-seconds" aria-labelledby="quick-title">
        <h2 id="quick-title" className={styles.quickTitle}>
          {copy.quickTitle}
        </h2>
        <ol className={styles.quickSteps}>
          {quick.map(([title, text], index) => (
            <li key={title}>
              <span className={styles.step} aria-hidden="true">
                {index + 1}
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <Numbered n={1} id="reading" title={copy.readTitle}>
        <p className={styles.version}>{REPORT_PROMPT_VERSION}</p>
        <p>{copy.readIntro}</p>
        <ol className={styles.rules}>
          {read.map(([title, text]) => (
            <li key={title}>
              <strong>{title}.</strong> {text}
            </li>
          ))}
        </ol>
      </Numbered>

      <Numbered n={2} id="measures" title={copy.measuresTitle}>
        <dl className={styles.spec}>
          {measures.map(([term, text]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Numbered>

      <Numbered n={3} id="labels" title={copy.labelsTitle}>
        <p>{copy.labelsText}</p>
        <p className={styles.vocabulary} lang="en">
          {Object.values(SYSTEM_FORBIDDEN_LABELS).flat().join(' · ')}
        </p>
      </Numbered>

      <Numbered n={4} id="techniques" title={copy.catalogueTitle}>
        <p>{copy.catalogueIntro(TECHNIQUES.length)}</p>
        <ul className={styles.techniques}>
          {TECHNIQUES.map((item) => (
            <li key={item.id} id={'t-' + item.id} className={styles.technique}>
              <h3>{techniqueName(item.id, locale)}</h3>
              <p>{techniqueShort(item.id, locale)}</p>
              <details className={styles.rulesFold}>
                <summary>{copy.rulesSummary}</summary>
                <dl lang="en">
                  <dt>{copy.counts}</dt>
                  <dd>{item.countsWhen}</dd>
                  <dt>{copy.notCounts}</dt>
                  <dd>{item.doesNotCountWhen}</dd>
                  <dt>{copy.matters}</dt>
                  <dd>{item.whyItMatters}</dd>
                </dl>
              </details>
            </li>
          ))}
        </ul>
      </Numbered>

      <Numbered n={5} id="wider" title={copy.wideTitle}>
        <p>{copy.wideIntro}</p>
        <dl className={styles.spec}>
          {steps.map(([term, text]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Numbered>

      <Numbered n={6} id="challenge" title={copy.wrongTitle}>
        <p>{copy.wrongText}</p>
        <dl className={styles.spec}>
          {[
            [p.history, p.historyText],
            [p.bias, p.biasText],
            [p.people, p.peopleText],
          ].map(([term, text]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <p>
          <a href={PROJECT_LINKS.challenge}>{copy.challenge} →</a>
        </p>
      </Numbered>

      <NextStep href="/" label={copy.next} />
    </main>
  );
}
