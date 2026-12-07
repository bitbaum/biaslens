'use client';

import { useState, type RefObject } from 'react';
import { useDictation } from '@bitbaum/chatkit/react';

import type { WriteCopy } from '@/lib/config/write-copy';
import type { InvestigationImage } from '@/lib/domain/investigation';
import { PhotoSearch } from '@/app/investigations/PhotoSearch';

import styles from './write.module.css';

export type Panel = 'speak' | 'improve' | 'photo' | 'image' | 'chart' | null;

/** Insert text at the caret of a textarea, through its React state. */
export function insertAt(
  ref: RefObject<HTMLTextAreaElement | null>,
  body: string,
  snippet: string,
  setBody: (next: string) => void,
) {
  const el = ref.current;
  const start = el?.selectionStart ?? body.length;
  const end = el?.selectionEnd ?? body.length;
  const before = body.slice(0, start);
  const after = body.slice(end);
  const pad = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
  const next = before + pad + snippet + (after.startsWith('\n') ? '' : '\n\n') + after;
  setBody(next);
  window.requestAnimationFrame(() => {
    el?.focus();
    const at = (before + pad + snippet).length;
    el?.setSelectionRange(at, at);
  });
}

/** Wrap the selection, or insert a placeholder, for the formatting buttons. */
export function wrapSelection(
  ref: RefObject<HTMLTextAreaElement | null>,
  body: string,
  before: string,
  after: string,
  placeholder: string,
  setBody: (next: string) => void,
) {
  const el = ref.current;
  const start = el?.selectionStart ?? body.length;
  const end = el?.selectionEnd ?? body.length;
  const chosen = body.slice(start, end) || placeholder;
  const next = body.slice(0, start) + before + chosen + after + body.slice(end);
  setBody(next);
  window.requestAnimationFrame(() => {
    el?.focus();
    el?.setSelectionRange(start + before.length, start + before.length + chosen.length);
  });
}

/** The chart block a writer starts from, its title and series named in their language. */
function chartTemplate(copy: WriteCopy): string {
  const title = JSON.stringify(copy.chartTemplateTitle);
  const series = JSON.stringify(copy.chartTemplateSeries);
  return `\`\`\`chart
{ "kind": "bar", "title": ${title}, "series": [{ "name": ${series}, "points": [["2024", 10], ["2025", 14], ["2026", 9]] }] }
\`\`\``;
}

/** Why the microphone did not work, in the writer's language. */
function problemText(copy: WriteCopy) {
  return {
    mic: copy.problemMic,
    silence: copy.problemSilence,
    unavailable: copy.problemUnavailable,
    fileTooLarge: copy.problemFileTooLarge,
    // Chatkit 0.3x names two more reasons a transcription is refused.
    signIn: copy.problemSignIn,
    busy: copy.problemBusy,
  } as const;
}

/**
 * Speaking to the composer. One microphone, two outcomes: the words become a
 * brief the writing help turns into an article, or they go straight into the
 * text. Chatkit's dictation does the listening — the same microphone as in
 * every chat on the site, with the server leg at /api/transcribe.
 */
export function SpeakPanel({
  copy,
  onBrief,
  onDictate,
  onEdit,
  busy,
  canDraft,
}: {
  copy: WriteCopy;
  onBrief: (brief: string) => void;
  onDictate: (text: string) => void;
  onEdit: () => void;
  busy: boolean;
  canDraft: boolean;
}) {
  const [heard, setHeard] = useState('');
  const dictation = useDictation({
    onText: (text) => {
      onEdit();
      setHeard((current) => (current ? current + ' ' + text : text).trim());
    },
    transcribeUrl: '/api/transcribe',
    rememberKey: 'biaslens:dictation',
    maxRecordingMs: 180_000,
  });
  if (!dictation.supported)
    return (
      <div className={styles.panel}>
        <p className={styles.meta}>{copy.speakUnsupported}</p>
      </div>
    );
  const listening = dictation.status === 'listening';
  return (
    <div className={styles.panel} aria-live="polite">
      <div className={styles.panelHead}>
        <h2>{copy.sayIt}</h2>
        <p className={styles.meta}>{copy.speakIntro}</p>
      </div>
      <div className={styles.panelActions}>
        <button
          type="button"
          className={`bb-button ${listening ? 'bb-button--secondary' : 'bb-button--primary'}`}
          onClick={() => (listening ? dictation.stop() : dictation.start())}
          disabled={dictation.status === 'transcribing' || busy}
        >
          {listening
            ? copy.done
            : dictation.status === 'transcribing'
              ? copy.transcribing
              : heard
                ? copy.sayMore
                : copy.startSpeaking}
        </button>
        {listening && (
          <button
            type="button"
            className="bb-button bb-button--secondary"
            onClick={dictation.cancel}
          >
            {copy.cancel}
          </button>
        )}
      </div>
      {listening && <p className={styles.live}>{dictation.liveText || copy.listening}</p>}
      {dictation.problem && (
        <p role="alert" className={styles.problemLine}>
          {problemText(copy)[dictation.problem]}
          {dictation.problemDetail ? ` ${dictation.problemDetail}` : ''}
          {dictation.canRetry && (
            <>
              {' '}
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => void dictation.retry()}
              >
                {copy.retryTake}
              </button>
            </>
          )}
        </p>
      )}
      <label className={styles.label} htmlFor="write-heard">
        {copy.heardLabel}
      </label>
      <textarea
        id="write-heard"
        className={`${styles.heard} bb-control`}
        value={heard}
        onChange={(event) => {
          onEdit();
          setHeard(event.target.value);
        }}
        placeholder={copy.heardPlaceholder}
        rows={4}
      />
      <div className={styles.panelActions}>
        <button
          type="button"
          className="bb-button bb-button--primary"
          disabled={!heard.trim() || busy || !canDraft}
          onClick={() => onBrief(heard.trim())}
        >
          {busy ? copy.writing : copy.writeFromThis}
        </button>
        <button
          type="button"
          className="bb-button bb-button--secondary"
          disabled={!heard.trim() || busy}
          onClick={() => {
            onDictate(heard.trim());
            setHeard('');
          }}
        >
          {copy.putInText}
        </button>
      </div>
      {!canDraft && <p className={styles.meta}>{copy.draftNeedsSignIn}</p>}
    </div>
  );
}

/** "Make it tighter", "fix the grammar", "add the other side": one instruction, spoken or typed. */
export function ImprovePanel({
  copy,
  onImprove,
  onEdit,
  busy,
  canUndo,
  onUndo,
}: {
  copy: WriteCopy;
  onImprove: (instruction: string) => void;
  onEdit: () => void;
  busy: boolean;
  canUndo: boolean;
  onUndo: () => void;
}) {
  const [instruction, setInstruction] = useState('');
  const dictation = useDictation({
    onText: (text) => {
      onEdit();
      setInstruction((current) => (current ? current + ' ' + text : text).trim());
    },
    transcribeUrl: '/api/transcribe',
    rememberKey: 'biaslens:dictation',
    maxRecordingMs: 60_000,
  });
  const suggestions = [
    copy.suggestFix,
    copy.suggestTighter,
    copy.suggestTitle,
    copy.suggestCounter,
  ];
  return (
    <div className={styles.panel}>
      <div className={styles.panelHead}>
        <h2>{copy.improveHeading}</h2>
        <p className={styles.meta}>{copy.improveIntro}</p>
      </div>
      <div className={styles.chips}>
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            className={styles.chip}
            onClick={() => {
              onEdit();
              setInstruction(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <div className={styles.improveRow}>
        <input
          className={`${styles.instruction} bb-control`}
          aria-label={copy.whatToChange}
          value={instruction}
          onChange={(event) => {
            onEdit();
            setInstruction(event.target.value);
          }}
          placeholder={copy.whatShouldChange}
          maxLength={1000}
        />
        {dictation.supported && (
          <button
            type="button"
            className="bb-button bb-button--secondary"
            onClick={() =>
              dictation.status === 'listening' ? dictation.stop() : dictation.start()
            }
            disabled={busy}
            aria-pressed={dictation.status === 'listening'}
          >
            {dictation.status === 'listening'
              ? copy.done
              : dictation.status === 'transcribing'
                ? '…'
                : copy.sayIt}
          </button>
        )}
      </div>
      {dictation.problem && (
        <p role="alert" className={styles.problemLine}>
          {problemText(copy)[dictation.problem]}
        </p>
      )}
      <div className={styles.panelActions}>
        <button
          type="button"
          className="bb-button bb-button--primary"
          disabled={!instruction.trim() || busy}
          onClick={() => onImprove(instruction.trim())}
        >
          {busy ? copy.working : copy.improve}
        </button>
        {canUndo && (
          <button type="button" className="bb-button bb-button--secondary" onClick={onUndo}>
            {copy.undoLast}
          </button>
        )}
      </div>
    </div>
  );
}

/** An openly licensed photo from Wikimedia Commons, dropped in as a figure with its credit. */
export function PhotoPanel({
  copy,
  onPick,
}: {
  copy: WriteCopy;
  onPick: (markdown: string) => void;
}) {
  const pick = (image: InvestigationImage) => {
    const caption = `${image.caption || image.alt} — ${image.credit}, ${image.license}`.replace(
      /"/g,
      '”',
    );
    onPick(`![${image.alt.replace(/[[\]]/g, '')}](${image.src} "${caption}")`);
  };
  return (
    <div className={styles.panel}>
      <PhotoSearch onPick={pick} copy={copy} />
    </div>
  );
}

/** A chart block bip-kit draws from the numbers; the writer edits the numbers in the text. */
export function ChartPanel({
  copy,
  onInsert,
}: {
  copy: WriteCopy;
  onInsert: (markdown: string) => void;
}) {
  const template = chartTemplate(copy);
  return (
    <div className={styles.panel}>
      <div className={styles.panelHead}>
        <h2>{copy.chartHeading}</h2>
        <p className={styles.meta}>{copy.chartIntro}</p>
      </div>
      <pre className={styles.code}>{template}</pre>
      <div className={styles.panelActions}>
        <button
          type="button"
          className="bb-button bb-button--primary"
          onClick={() => onInsert(template)}
        >
          {copy.chartInsert}
        </button>
      </div>
    </div>
  );
}
