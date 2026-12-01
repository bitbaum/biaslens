'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import { Fragment, useMemo, useState } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import type { NoteBasis, VoiceNote } from '@/lib/rewrite/run';

import { AskPassage } from './AskPassage';
import styles from './annotated.module.css';

const ORDER: NoteBasis[] = ['assumed', 'known', 'article'];

type Segment = { text: string; note: number | null };

/** Cut a paragraph at the passages that carry a note; unmatched notes are simply not marked. */
export function segments(paragraph: string, notes: VoiceNote[]): Segment[] {
  const hits = notes
    .map((note, index) => ({ index, at: paragraph.indexOf(note.quote), length: note.quote.length }))
    .filter((hit) => hit.at >= 0)
    .sort((a, b) => a.at - b.at);
  const out: Segment[] = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.at < cursor) continue;
    if (hit.at > cursor) out.push({ text: paragraph.slice(cursor, hit.at), note: null });
    out.push({ text: paragraph.slice(hit.at, hit.at + hit.length), note: hit.index });
    cursor = hit.at + hit.length;
  }
  if (cursor < paragraph.length) out.push({ text: paragraph.slice(cursor), note: null });
  return out;
}

/** A web search for what the passage claims the speaker holds: the name and its first words. */
export function lookUpUrl(speaker: string, quote: string): string {
  const words = quote
    .replace(/[«»„“”"]/g, '')
    .split(/\s+/)
    .slice(0, 10)
    .join(' ');
  return 'https://duckduckgo.com/?q=' + encodeURIComponent(`"${speaker}" ${words}`);
}

/**
 * A simulated person's text that can explain itself. Assumed positions are
 * always marked; the others appear when their chip is switched on. A tap on a
 * passage opens its reason right under the paragraph, so the text stays the
 * text and the reasons are one tap deep. Where `onCorrect` is given, an
 * assumed or unchecked position can be changed and the text written again.
 */
export function AnnotatedText({
  text,
  notes,
  language,
  onCorrect,
  busy = false,
  speaker,
  articleUrl,
  readingPath,
  askReportId,
}: {
  text: string;
  notes: VoiceNote[];
  language: OutputLanguage;
  /** Whose voice this is: with it, a note offers a web search for the passage. */
  speaker?: string;
  /** The article answered, when it has an address. */
  articleUrl?: string | null;
  /** The public reading of that article here, when there is one. */
  readingPath?: string | null;
  /** A saved reading whose article can be read again: offers "Ask AI about this" on each note. */
  askReportId?: string | null;
  onCorrect?: (note: VoiceNote, instead: string) => void;
  busy?: boolean;
}) {
  const copy = rewriteCopy(language).notes;
  const [shown, setShown] = useState<Set<NoteBasis>>(new Set(['assumed']));
  const [open, setOpen] = useState<number | null>(null);
  const [changing, setChanging] = useState(false);
  const [instead, setInstead] = useState('');
  const paragraphs = useMemo(
    () => text.split(/\n{2,}/).map((paragraph) => paragraph.replace(/\s+/g, ' ').trim()),
    [text],
  );
  const counts = (basis: NoteBasis) => notes.filter((note) => note.basis === basis).length;

  const toggle = (basis: NoteBasis) =>
    setShown((current) => {
      const next = new Set(current);
      if (next.has(basis)) next.delete(basis);
      else next.add(basis);
      return next;
    });
  const pick = (index: number) => {
    setOpen((current) => (current === index ? null : index));
    setChanging(false);
    setInstead('');
  };

  return (
    <div className={styles.annotated}>
      <div className={styles.bar}>
        <p className={styles.title}>{copy.title}</p>
        {notes.length ? (
          <>
            <div className={styles.chips} role="group" aria-label={copy.title}>
              {ORDER.filter((basis) => counts(basis) > 0).map((basis) => (
                <button
                  key={basis}
                  type="button"
                  className={styles.chip}
                  data-basis={basis}
                  aria-pressed={shown.has(basis)}
                  onClick={() => toggle(basis)}
                >
                  <span className={styles.dot} aria-hidden="true" />
                  {copy.basis[basis]} · {counts(basis)}
                </button>
              ))}
            </div>
            <p className={styles.hint}>{copy.hint}</p>
            {notes.every((note) => note.basis === 'assumed') && (
              <p className={styles.hint}>
                <strong>{copy.allAssumed}</strong>
              </p>
            )}
          </>
        ) : (
          <p className={styles.hint}>{copy.none}</p>
        )}
      </div>

      {paragraphs.map((paragraph, index) => {
        const parts = segments(paragraph, notes);
        const opened = parts.find((part) => part.note !== null && part.note === open);
        const note = opened ? notes[opened.note!]! : null;
        return (
          <Fragment key={index}>
            <p>
              {parts.map((part, at) => {
                const marked = part.note !== null ? notes[part.note]! : null;
                if (!marked || !shown.has(marked.basis)) return <span key={at}>{part.text}</span>;
                // A span, not a <button>: a button is one box and cannot wrap with the sentence.
                return (
                  <span
                    key={at}
                    role="button"
                    tabIndex={0}
                    className={styles.mark}
                    data-basis={marked.basis}
                    aria-expanded={open === part.note}
                    aria-label={`${copy.basis[marked.basis]}: ${part.text}`}
                    onClick={() => pick(part.note!)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        pick(part.note!);
                      }
                    }}
                  >
                    {part.text}
                  </span>
                );
              })}
            </p>
            {note && shown.has(note.basis) && (
              <aside className={styles.note} data-basis={note.basis}>
                <p className={styles.noteHead}>
                  <span className={styles.tag} data-basis={note.basis}>
                    {copy.basis[note.basis]}
                  </span>
                  <button type="button" className={styles.link} onClick={() => setOpen(null)}>
                    {copy.close}
                  </button>
                </p>
                <p className={styles.explain}>{copy.explain[note.basis]}</p>
                <p className={styles.why}>{note.why}</p>
                {/* Ways to check it oneself: links written by code, never by the model. */}
                <p className={styles.ways}>
                  {speaker && (
                    <a
                      href={lookUpUrl(speaker, note.quote)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {copy.lookUp}
                    </a>
                  )}
                  {articleUrl && (
                    <a href={articleUrl} target="_blank" rel="noopener noreferrer">
                      {copy.openArticle}
                    </a>
                  )}
                  {readingPath && <a href={readingPath}>{copy.seeReading}</a>}
                </p>
                {askReportId && (
                  <AskPassage
                    key={note.quote}
                    reportId={askReportId}
                    quote={note.quote}
                    language={language}
                  />
                )}
                {onCorrect && note.basis !== 'article' && !changing && (
                  <button type="button" className={styles.link} onClick={() => setChanging(true)}>
                    {copy.change}
                  </button>
                )}
                {onCorrect && changing && (
                  <div className={styles.change}>
                    <DictationField
                      label={copy.changeLabel}
                      value={instead}
                      onValueChange={setInstead}
                      maxLength={400}
                      rows={2}
                      placeholder={copy.changePlaceholder}
                      voice={{
                        transcribeUrl: '/api/transcribe',
                        rememberKey: 'biaslens:dictation',
                      }}
                    />
                    <button
                      type="button"
                      className="bb-button bb-button--secondary"
                      disabled={busy || instead.trim().length < 3}
                      onClick={() => onCorrect(note, instead.trim())}
                    >
                      {copy.changeSubmit}
                    </button>
                  </div>
                )}
              </aside>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
