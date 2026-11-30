'use client';

import { AskVoice } from '@/app/_components/voices/AskVoice';
import type { Report } from '@/lib/analysis/report';
import type { OutputLanguage } from '@/lib/config/languages';
import type { ReportCopy } from '@/lib/config/report-copy';
import { normalizeName } from '@/lib/entities/wikidata';
import { rankFindings } from '@/lib/replies/findings';

import styles from './report.module.css';

/** The people an article names who could answer it: named people, not documents or anonymous sources. */
export function answerers(report: Report, limit = 4): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const voice of report.voices) {
    if (voice.kind !== 'person') continue;
    const name = voice.name.trim();
    // A single word ("Müller") is not enough to find the right person's record.
    if (name.split(/\s+/).length < 2) continue;
    const key = normalizeName(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
    if (names.length === limit) break;
  }
  return names;
}

/**
 * A reading's first screen: the three findings that matter most (ranked in
 * code, the same as a reply card), each one tap from its passage, and under
 * them the people the article names, one tap from their answer.
 */
export function FirstScreen({
  report,
  language,
  copy,
  reportId,
  onShow,
  marked,
}: {
  report: Report;
  language: OutputLanguage;
  copy: ReportCopy;
  /** Only a saved reading can be answered. */
  reportId?: string;
  onShow?: (annotationId: string) => void;
  /** The passages that are marked in the text, so a button never leads nowhere. */
  marked?: Set<string>;
}) {
  const findings = rankFindings(report, language).slice(0, 3);
  const names = reportId ? answerers(report) : [];
  return (
    <section className={styles.first} aria-labelledby="first-findings">
      <h3 id="first-findings" className={styles.kicker}>
        {copy.first.findings}
      </h3>
      <ol className={styles.findings}>
        {findings.map((finding) => (
          <li key={finding.id}>
            <p>{finding.text}</p>
            {finding.passage && onShow && marked?.has('a-' + finding.id.slice(2)) && (
              <button
                type="button"
                className={styles.textButton}
                onClick={() => onShow('a-' + finding.id.slice(2))}
              >
                {copy.first.show}
              </button>
            )}
          </li>
        ))}
      </ol>
      {reportId && names.length > 0 && (
        <div className={styles.answerers}>
          <h3 className={styles.kicker}>{copy.first.answer}</h3>
          <p className={styles.meta}>{copy.first.answerHint}</p>
          <ul>
            {names.map((name) => (
              <li key={name}>
                <AskVoice reportId={reportId} name={name} language={language} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <a className={styles.textLink} href="#full-reading">
        {copy.first.fullReading} ↓
      </a>
    </section>
  );
}
