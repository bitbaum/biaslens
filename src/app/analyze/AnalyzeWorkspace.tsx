'use client';

import Link from 'next/link';
import { DictationField } from '@bitbaum/chatkit/react';
import { HeroSection } from '@bitbaum/sitekit/react';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';

import { EXAMPLE_ARTICLE } from '@/lib/analysis/example';
import { errorText, type ApiError } from '@/lib/client/api-error';
import {
  CHOSEN_LANGUAGE_KEY,
  OUTPUT_LANGUAGE_CODES,
  OUTPUT_LANGUAGES,
  readerLanguage,
  type OutputLanguage,
} from '@/lib/config/languages';
import type { PerspectiveId } from '@/lib/config/perspectives';
import { reportCopy } from '@/lib/config/report-copy';
import { siteCopy, type SiteCopy } from '@/lib/config/site-copy';

import { ReplyLauncher } from '@/app/_components/replies/ReplyLauncher';
import { RewriteStudio } from '@/app/_components/rewrite/RewriteStudio';
import { ShareBar } from '@/app/_components/share/ShareBar';

import { ArticleConversation } from './ArticleConversation';
import { SavedLink } from './SavedLink';
import { ReportView, type ReportResult } from './report/ReportView';
import { analyzeHero } from './hero';
import { useAnalysis } from './useAnalysis';
import styles from './analyze.module.css';

type Mode = 'url' | 'text' | 'pdf';

const MIN_TEXT_LENGTH = 200;

const noSubscription = () => () => undefined;

const STAGE_KEY = {
  queued: 'queued',
  'reading-source': 'readingSource',
  reading: 'reading',
  assessing: 'assessing',
  checking: 'checking',
} as const;

export type IncomingArticle = { id: string; title: string; text: string };

/** The language a reading is asked in: the reader's choice, else this browser's. Read at the moment of asking. */
function currentLanguage(chosen: OutputLanguage | null): OutputLanguage {
  return chosen ?? readerLanguage(rememberedLanguage(), navigator.languages ?? []);
}

/**
 * The examination page. Before a reading: one form with one primary action
 * (Examine). With a reading: the reading alone, its one next action and its
 * folded sections; the form returns with "Examine another article". The page's
 * words follow the reader's language (`locale`); the reading follows the
 * report language chosen here, end to end.
 */
export function AnalyzeWorkspace({
  locale,
  incoming,
  incomingArticle = null,
  incomingLanguage = null,
  defaultLens = null,
  aiLenses = false,
}: {
  locale: OutputLanguage;
  incoming: string | null;
  /** The report language chosen before arriving (`?lang=`, from the home page). */
  incomingLanguage?: OutputLanguage | null;
  incomingArticle?: IncomingArticle | null;
  defaultLens?: PerspectiveId | 'neutral' | null;
  aiLenses?: boolean;
}) {
  const copy = siteCopy(locale).examine;
  const [mode, setMode] = useState<Mode>(incomingArticle ? 'text' : 'url');
  const [url, setUrl] = useState(incoming ?? '');
  const [text, setText] = useState(
    incomingArticle ? incomingArticle.title + '\n\n' + incomingArticle.text : '',
  );
  const [chosenLanguage, setChosenLanguage] = useState<OutputLanguage | null>(incomingLanguage);
  // The language the reader chose last time, else the browser's: a Swiss
  // reader gets a Swiss German report unless they choose otherwise.
  const browserLanguage = useSyncExternalStore(
    noSubscription,
    () => readerLanguage(rememberedLanguage(), navigator.languages ?? []),
    () => locale,
  );
  const language = chosenLanguage ?? browserLanguage;
  const [pdfNote, setPdfNote] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const analysis = useAnalysis();
  const reportRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);

  // "No link? Paste the text" from the home page lands on the paste box.
  useEffect(() => {
    const fromHash = () => {
      if (window.location.hash === '#paste') setMode('text');
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, []);

  // /analyze?u=<link>, the address prefix and the phone's share menu all land
  // here: fill the form and start, exactly as if the reader had pressed Examine.
  // The language is read now, in the browser, not from the first (server)
  // render: that render cannot know the browser's languages or the reader's
  // last choice, and asked in its language while the menu showed another.
  useEffect(() => {
    if ((!incoming && !incomingArticle) || startedRef.current) return;
    startedRef.current = true;
    const outputLanguage = currentLanguage(chosenLanguage);
    const request = incomingArticle
      ? { text: incomingArticle.title + '\n\n' + incomingArticle.text, outputLanguage }
      : { url: incoming ?? undefined, outputLanguage };
    void analysis.run(request).then((result) => {
      if (result) window.scrollTo({ top: 0, behavior: 'smooth' });
      // The author's own examination is remembered on the article page.
      if (result?.saved && incomingArticle)
        void fetch(`/api/writing/${incomingArticle.id}/report`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ reportId: result.saved.id }),
        }).catch(() => undefined);
    });
  }, [incoming, incomingArticle, analysis, chosenLanguage]);

  const busy = analysis.busy || pdfBusy;
  const canSubmit =
    mode === 'url'
      ? url.trim().length > 0
      : mode === 'text' && text.trim().length >= MIN_TEXT_LENGTH;
  const sourceFailed = ['SOURCE_UNAVAILABLE', 'SOURCE_TOO_SHORT'].includes(
    analysis.error?.code ?? '',
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !canSubmit) return;
    const result = await analysis.run({
      url: url.trim() || undefined,
      text: mode === 'text' ? text : undefined,
      outputLanguage: currentLanguage(chosenLanguage),
    });
    if (result) {
      window.setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        reportRef.current?.focus({ preventScroll: true });
      }, 50);
    }
  };

  const choose = (next: Mode) => {
    setMode(next);
    analysis.clearError();
  };

  const uploadPdf = async (file: File) => {
    setPdfBusy(true);
    setPdfNote(null);
    analysis.clearError();
    try {
      const response = await fetch('/api/extract-pdf', {
        method: 'POST',
        headers: { 'content-type': 'application/pdf' },
        body: file,
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        text?: string;
        pages?: number;
        truncated?: boolean;
        error?: ApiError;
      };
      if (!payload.ok || !payload.text) {
        setPdfNote(errorText(payload.error, locale, copy.pdfFailed, response.status));
        return;
      }
      setText(payload.text);
      setMode('text');
      setPdfNote(copy.pdfRead(file.name, payload.pages ?? 1, payload.truncated ? 'yes' : null));
    } catch {
      setPdfNote(copy.pdfUpload);
    } finally {
      setPdfBusy(false);
    }
  };

  if (analysis.result) {
    return (
      <main id="main-content" className={`${styles.page} bb-frame`}>
        <div ref={reportRef} tabIndex={-1} className={styles.reportTarget}>
          <AnalysisResult result={analysis.result} defaultLens={defaultLens} aiLenses={aiLenses} />
        </div>
        <p className={styles.another}>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            onClick={() => {
              analysis.setResult(null);
              window.scrollTo({ top: 0 });
            }}
          >
            {copy.another}
          </button>
        </p>
      </main>
    );
  }

  return (
    <main id="main-content" className={`${styles.page} bb-frame`}>
      <HeroSection appearance="application" section={analyzeHero(locale)} />

      <div className={styles.inputGrid}>
        <section className={styles.tool} aria-label={copy.formLabel}>
          <div
            className={`${styles.modeSwitch} bb-choice-row`}
            role="group"
            aria-label={copy.chooseFormat}
          >
            {(['url', 'text', 'pdf'] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={mode === value ? styles.activeMode : styles.modeButton}
                disabled={busy}
                aria-pressed={mode === value}
                onClick={() => choose(value)}
              >
                {copy.modes[value]}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className={styles.form} id="paste">
            {mode === 'pdf' ? (
              <>
                <label className={styles.fieldLabel} htmlFor="article-pdf">
                  {copy.pdfLabel}
                </label>
                <input
                  id="article-pdf"
                  className={`${styles.input} bb-control`}
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadPdf(file);
                  }}
                />
                <p className={styles.hint}>{copy.pdfHint}</p>
              </>
            ) : (
              <>
                <label className={styles.fieldLabel} htmlFor="article-url">
                  {mode === 'url' ? copy.urlLabel : copy.urlOptional}
                </label>
                <input
                  id="article-url"
                  disabled={busy}
                  className={`${styles.input} bb-control`}
                  type="url"
                  inputMode="url"
                  placeholder={copy.urlPlaceholder}
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  required={mode === 'url'}
                  maxLength={2048}
                  autoComplete="url"
                />
              </>
            )}

            {mode === 'text' && (
              <>
                <DictationField
                  id="article-text"
                  label={copy.textLabel}
                  disabled={busy}
                  placeholder={copy.textPlaceholder}
                  rows={9}
                  value={text}
                  onValueChange={setText}
                  maxLength={30_000}
                  required
                  voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
                />
                <p className={styles.hint}>
                  {copy.charCount(text.trim().length.toLocaleString(OUTPUT_LANGUAGES[locale].html))}
                </p>
              </>
            )}
            {pdfNote && (
              <p className={styles.notice} role="status">
                {pdfNote}
              </p>
            )}

            <div className={styles.languageRow}>
              <label htmlFor="analysis-language">{copy.reportLanguage}</label>
              <select
                id="analysis-language"
                disabled={busy}
                className={`${styles.input} bb-control`}
                value={language}
                aria-describedby="analysis-language-hint"
                onChange={(event) => {
                  setChosenLanguage(event.target.value as OutputLanguage);
                  rememberLanguage(event.target.value);
                }}
              >
                {OUTPUT_LANGUAGE_CODES.map((code) => (
                  <option key={code} value={code}>
                    {OUTPUT_LANGUAGES[code].label}
                  </option>
                ))}
              </select>
              <span id="analysis-language-hint" className={styles.srOnly}>
                {copy.reportLanguageHint}
              </span>
            </div>

            {mode !== 'pdf' && (
              <div className={`${styles.formBottom} bb-actions`}>
                <button
                  className={`${styles.submit} bb-button bb-button--primary`}
                  type="submit"
                  disabled={!canSubmit || busy}
                >
                  {analysis.busy ? copy.examining : copy.submit}
                </button>
                <p className={styles.hint}>{copy.aiHint}</p>
              </div>
            )}
          </form>

          <div role="status" aria-live="polite">
            {(analysis.busy || pdfBusy) && (
              <div className={styles.progress}>
                <p>
                  {pdfBusy ? copy.stages.pdf : copy.stages[STAGE_KEY[analysis.stage ?? 'reading']]}
                </p>
                {analysis.busy && (
                  <>
                    <p className={styles.hint}>{copy.usually}</p>
                    <button type="button" className={styles.pasteFallback} onClick={analysis.stop}>
                      {copy.stop}
                    </button>
                  </>
                )}
              </div>
            )}
            {analysis.error && (
              <div role="alert" className={styles.error}>
                <strong>{copy.unavailable}</strong>
                <p>{errorText(analysis.error, locale)}</p>
                {mode === 'url' && sourceFailed && (
                  <button
                    type="button"
                    className={styles.pasteFallback}
                    onClick={() => choose('text')}
                  >
                    {copy.pasteInstead} →
                  </button>
                )}
              </div>
            )}
          </div>
          <p className={styles.exampleRow}>
            <button
              type="button"
              onClick={() => {
                if (busy) return;
                setMode('text');
                setUrl('');
                setText(EXAMPLE_ARTICLE);
                analysis.setResult(null);
              }}
              disabled={busy}
            >
              {copy.tryExample}
            </button>
          </p>
        </section>
        <AboutAnalysis copy={copy} />
      </div>
    </main>
  );
}

/**
 * A reading with its one next action (send a reply) and, folded under it, the
 * rewrite studio and the questions: every word in the report's language.
 */
function AnalysisResult({
  result,
  defaultLens = null,
  aiLenses = false,
}: {
  result: ReportResult;
  defaultLens?: PerspectiveId | 'neutral' | null;
  aiLenses?: boolean;
}) {
  const copy = reportCopy(result.language);
  const saveJson = () => {
    const exported = {
      schema: 'biaslens-analysis@2',
      warning: 'Provisional AI-generated reading; not independently fact-checked.',
      ...result,
    };
    const blob = new Blob([JSON.stringify(exported, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const location = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = location;
    link.download = 'biaslens-report-' + result.run.generatedAt.slice(0, 10) + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(location), 0);
  };
  const saved = result.saved;
  return (
    <ReportView
      result={result}
      reportId={saved?.id}
      actions={
        saved ? (
          <>
            <ReplyLauncher reportId={saved.id} result={result} />
            <ShareBar
              path={`/r/${saved.id}`}
              title={result.report.title}
              text={result.report.insight.headline}
              imagePath={`/r/${saved.id}/opengraph-image`}
              language={result.language}
              shareTone="secondary"
            />
            <SavedLink id={saved.id} cached={saved.cached} language={result.language} />
          </>
        ) : undefined
      }
      panels={[
        ...(saved
          ? [
              {
                id: 'rewrite',
                title: copy.tabs.rewrite,
                hint: copy.tabs.rewriteHint,
                content: (
                  <RewriteStudio
                    reportId={saved.id}
                    result={result}
                    defaultLens={defaultLens}
                    aiLenses={aiLenses}
                  />
                ),
              },
            ]
          : []),
        ...(result.sourceText
          ? [
              {
                id: 'ask',
                title: copy.sections.ask,
                hint: copy.tabs.askHint,
                content: (
                  <ArticleConversation
                    sourceText={result.sourceText}
                    sourceDigest={result.origin.textSha256}
                    title={result.report.title}
                    outputLanguage={result.language}
                    starters={result.report.questions.slice(0, 2)}
                  />
                ),
              },
            ]
          : []),
      ]}
      developer={
        <button type="button" className={styles.exportBtn} onClick={saveJson}>
          {copy.developer}
        </button>
      }
    />
  );
}

function AboutAnalysis({ copy }: { copy: SiteCopy['examine'] }) {
  const about = copy.about;
  return (
    <aside className={styles.about}>
      <h2>{about.title}</h2>
      <div className={styles.aboutGrid}>
        <div>
          <span>01</span>
          <div>
            <h3>{about.who}</h3>
            <p>{about.whoText}</p>
          </div>
        </div>
        <div>
          <span>02</span>
          <div>
            <h3>{about.marked}</h3>
            <p>{about.markedText}</p>
          </div>
        </div>
        <div>
          <span>03</span>
          <div>
            <h3>{about.numbers}</h3>
            <p>{about.numbersText}</p>
          </div>
        </div>
      </div>
      <p className={styles.aboutNote}>{about.note}</p>
      <Link href="/methodology">{about.how} →</Link>
    </aside>
  );
}

/** The report language this browser chose before, if storage is available. */
function rememberedLanguage(): string | null {
  try {
    return localStorage.getItem(CHOSEN_LANGUAGE_KEY);
  } catch {
    return null;
  }
}

function rememberLanguage(language: string): void {
  try {
    localStorage.setItem(CHOSEN_LANGUAGE_KEY, language);
  } catch {
    // Private browsing or full storage: the choice holds for this page only.
  }
}
