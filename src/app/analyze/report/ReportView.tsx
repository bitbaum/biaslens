'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { ProfileName } from '@/app/_components/profile/ProfileName';

import { reportAnnotations, type AnnotationKind } from '@/lib/analysis/annotations';
import { bylineDay, bylineParts } from '@/lib/analysis/byline';
import { glanceSentences } from '@/lib/analysis/glance';
import type { ReportResult } from '@/lib/analysis/run';
import { OUTPUT_LANGUAGES } from '@/lib/config/languages';
import { reportCopy } from '@/lib/config/report-copy';

import { AnnotatedText } from './AnnotatedText';
import { FirstScreen } from './FirstScreen';
import { PassagePanel } from './PassagePanel';
import {
  ArgumentsSection,
  ClaimsSection,
  DetectionsSection,
  FiguresSection,
  VoicesSection,
} from './Sections';
import styles from './report.module.css';

export type { ReportResult };

/**
 * One report, rendered the same everywhere it appears: right after an
 * analysis, on its saved page and inside a reply. `actions` is where the page
 * puts its one primary action (Share), `after` holds the conversation.
 */
export function ReportView({
  result,
  actions,
  after,
  reportId,
}: {
  result: ReportResult;
  actions?: ReactNode;
  after?: ReactNode;
  /** The saved reading's id: with it, the people the article names can be asked to answer. */
  reportId?: string;
}) {
  const { report, language } = result;
  const copy = reportCopy(language);
  const annotations = useMemo(() => reportAnnotations(report), [report]);
  const counts = useMemo(() => {
    const value = { detection: 0, voice: 0, claim: 0, figure: 0 } as Record<AnnotationKind, number>;
    for (const annotation of annotations) value[annotation.kind]++;
    return value;
  }, [annotations]);
  const marked = useMemo(() => new Set(annotations.map((item) => item.id)), [annotations]);
  const [visible, setVisible] = useState<Set<AnnotationKind>>(new Set(['detection', 'voice']));
  const [selected, setSelected] = useState<string[]>([]);
  // The findings come first; the full reading opens on demand, or by itself
  // when a link points into it (#full-reading, #report-…).
  const [full, setFull] = useState(false);
  useEffect(() => {
    const open = () => {
      if (/^#(full-reading|report-)/.test(window.location.hash)) setFull(true);
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const show = useCallback(
    (annotationId: string) => {
      const annotation = annotations.find((item) => item.id === annotationId);
      if (!annotation) return;
      setVisible((current) => new Set([...current, annotation.kind]));
      setSelected([annotationId]);
      setFull(true);
      window.setTimeout(() => {
        const element = document.querySelector(`[data-annotations~="${annotationId}"]`);
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    },
    [annotations],
  );

  const selectedAnnotations = annotations.filter((annotation) => selected.includes(annotation.id));
  const originLine =
    result.origin.kind === 'retrieved-page'
      ? copy.origin.page
      : result.origin.kind === 'retrieved-pdf'
        ? copy.origin.pdf
        : result.origin.url
          ? copy.origin.pastedWithUrl
          : copy.origin.pasted;
  const locale = OUTPUT_LANGUAGES[language].html;
  // Missing parts are left out with their separator: never "unknown · Al Jazeera · unknown".
  const byline = bylineParts(report.byline, locale);
  const bylineDate = bylineDay(report.byline.date);
  const bylineNodes: ReactNode[] = [
    ...byline.authors.map((author) => (
      <ProfileName
        key={'a-' + author}
        name={author}
        role="author"
        context={byline.publication}
        language={language}
      />
    )),
    byline.publication && (
      <ProfileName
        key="publication"
        name={byline.publication}
        role="outlet"
        context={null}
        language={language}
      />
    ),
    byline.date && bylineDate && (
      <time key="date" dateTime={bylineDate} suppressHydrationWarning>
        {byline.date}
      </time>
    ),
  ].filter(Boolean);

  return (
    <article
      className={styles.report}
      lang={OUTPUT_LANGUAGES[language].html}
      aria-label={report.title}
    >
      <header className={styles.masthead}>
        <p className={styles.note}>{copy.aiNote}</p>
        <p className={styles.genre}>{copy.genre[report.genre]}</p>
        <h2 className={styles.title}>{report.title}</h2>
        {bylineNodes.length > 0 && (
          <p className={styles.byline}>
            {bylineNodes.map((part, index) => (
              <Fragment key={index}>
                {index > 0 && ' · '}
                {part}
              </Fragment>
            ))}
          </p>
        )}
        <p className={styles.meta}>
          {originLine}
          {report.byline.source === 'page-metadata' && ' · ' + copy.bylineFromPage}
        </p>
        {result.origin.url && (
          <a className={styles.textLink} href={result.origin.url} target="_blank" rel="noreferrer">
            {copy.openSource} →
          </a>
        )}
        {result.origin.truncated && <p className={styles.warning}>{copy.truncated}</p>}
      </header>

      <FirstScreen
        report={report}
        language={language}
        copy={copy}
        reportId={reportId}
        onShow={result.sourceText ? show : undefined}
        marked={marked}
      />

      {actions && <div className={styles.actions}>{actions}</div>}

      <h3 id="full-reading" className={styles.fullReading}>
        {copy.first.fullReading}
      </h3>

      {!full ? (
        <div className={styles.more}>
          <p>{copy.first.moreHint}</p>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            aria-controls="full-reading-body"
            aria-expanded={false}
            onClick={() => setFull(true)}
          >
            {copy.first.showFull}
          </button>
        </div>
      ) : (
        <div id="full-reading-body">
          <section className={styles.glance} aria-label={copy.sections.glance}>
            <h3 className={styles.kicker}>{copy.sections.glance}</h3>
            <p>{glanceSentences(report, language).join(' ')}</p>
            <p className={styles.summary}>{report.summary}</p>
          </section>

          <section className={styles.insight} aria-label={copy.sections.keyAssumption}>
            <p className={styles.kicker}>{copy.sections.keyAssumption}</p>
            <h3>{report.insight.headline}</h3>
            <p>{report.insight.explanation}</p>
            <div className={styles.twoUp}>
              <div>
                <h4>{copy.sections.assumption}</h4>
                <p>{report.insight.assumption}</p>
              </div>
              <div>
                <h4>{copy.sections.test}</h4>
                <p>{report.insight.test}</p>
              </div>
            </div>
          </section>

          <nav className={styles.jump} aria-label={copy.jump}>
            {result.sourceText && <a href="#report-text">{copy.nav.article}</a>}
            <a href="#report-voices">{copy.nav.voices}</a>
            <a href="#report-figures">{copy.nav.figures}</a>
            <a href="#report-claims">{copy.nav.claims}</a>
            <a href="#report-arguments">{copy.nav.arguments}</a>
          </nav>

          {result.sourceText && (
            <section id="report-text" className={styles.section}>
              <h3>{copy.sections.article}</h3>
              <AnnotatedText
                text={result.sourceText}
                annotations={annotations}
                visible={visible}
                onToggle={(kind) =>
                  setVisible((current) => {
                    const next = new Set(current);
                    if (next.has(kind)) next.delete(kind);
                    else next.add(kind);
                    return next;
                  })
                }
                selected={selected[0] ?? null}
                onSelect={setSelected}
                counts={counts}
                copy={copy}
              />
              <PassagePanel
                annotations={selectedAnnotations}
                report={report}
                language={language}
                copy={copy}
                onClose={() => setSelected([])}
              />
            </section>
          )}

          <DetectionsSection
            report={report}
            language={language}
            onShow={result.sourceText ? show : undefined}
          />
          <VoicesSection
            report={report}
            language={language}
            onShow={result.sourceText ? show : undefined}
          />
          <FiguresSection
            report={report}
            language={language}
            onShow={result.sourceText ? show : undefined}
          />
          <ClaimsSection
            report={report}
            language={language}
            onShow={result.sourceText ? show : undefined}
          />
          <ArgumentsSection report={report} language={language} />
        </div>
      )}

      {after}

      <details className={styles.provenance}>
        <summary>{copy.sections.provenance}</summary>
        <p>
          {copy.provenance.grounded(report.quality.groundedQuotes, report.quality.proposedQuotes)}
        </p>
        {report.quality.droppedItems > 0 && (
          <p>{copy.provenance.dropped(report.quality.droppedItems)}</p>
        )}
        <p>
          Method {result.run.methodVersion} · Prompt {result.run.promptVersion} ·{' '}
          {result.run.passes.map((pass) => `${pass.pass}: ${pass.modelId ?? '—'}`).join(' · ')} ·{' '}
          {result.run.generatedAt}
        </p>
        <p>
          {copy.provenance.digest}: <code>{result.origin.textSha256}</code>
        </p>
        <p>{copy.provenance.notStored}</p>
        <Link className={styles.textLink} href="/methodology">
          {copy.provenance.challenge} →
        </Link>
      </details>
    </article>
  );
}
