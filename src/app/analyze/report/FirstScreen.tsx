'use client';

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
 * code, the same as a reply card), each one tap from its passage. Who could
 * answer, and everything else, is folded under it (ReportView).
 */
export function FirstScreen({
  report,
  language,
  copy,
  onShow,
  marked,
}: {
  report: Report;
  language: OutputLanguage;
  copy: ReportCopy;
  onShow?: (annotationId: string) => void;
  /** The passages that are marked in the text, so a button never leads nowhere. */
  marked?: Set<string>;
}) {
  const findings = rankFindings(report, language).slice(0, 3);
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
    </section>
  );
}
