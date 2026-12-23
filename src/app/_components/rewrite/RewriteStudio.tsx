'use client';

import { DictationField } from '@bitbaum/chatkit/react';
import { useEffect, useState } from 'react';

import { useWritingOperation } from '@/app/_components/writing/useWritingOperation';
import { ReplyComposer } from '@/app/_components/replies/ReplyComposer';
import type { ReportResult } from '@/lib/analysis/run';
import { AI_LENSES } from '@/lib/config/lenses';
import { localized, PERSPECTIVES, type PerspectiveId } from '@/lib/config/perspectives';
import { writingLanguage } from '@/lib/config/languages';
import { errorText, type ApiError } from '@/lib/client/api-error';
import { readOwnModel } from '@/lib/client/local';
import { requestRewrite, waitMessage } from '@/lib/client/rewrite-request';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import {
  REWRITE_LENGTHS,
  VOICES_FOR,
  type RewriteForm,
  type RewriteLength,
  type Voice,
  type VoiceKind,
} from '@/lib/config/rewrite-modes';
import { STYLE_PRESETS, type StylePresetId } from '@/lib/config/style-presets';

import { RewriteResultView, type StudioRewrite } from './RewriteResultView';
import styles from './rewrite.module.css';
import { BRAND } from '@/lib/config/brand';

type Candidate = { qid: string; label: string; description: string | null };

/** Where a reader may already have an assistant. Links only: nothing is sent there by BiasLens. */
const OWN_APPS = [
  { name: 'ChatGPT', url: 'https://chatgpt.com/' },
  { name: 'Claude', url: 'https://claude.ai/new' },
  { name: 'Gemini', url: 'https://gemini.google.com/app' },
  { name: 'Le Chat', url: 'https://chat.mistral.ai/' },
];

/**
 * The same facts, told another way — or an answer to the article. Every result
 * carries a label written by code, and a rewrite of the article comes with a
 * check of which facts it kept, changed, dropped or added.
 */
type Props = {
  reportId: string;
  result: ReportResult;
  defaultLens?: PerspectiveId | 'neutral' | null;
  /** Extra AI lenses from config; off unless FEATURE_AI_LENSES=1. */
  aiLenses?: boolean;
};
export function RewriteStudio(props: Props) {
  return <RewriteWorkspace key={props.reportId} {...props} />;
}
function RewriteWorkspace({ reportId, result, defaultLens, aiLenses = false }: Props) {
  const copy = rewriteCopy(result.language);
  const [form, setForm] = useState<RewriteForm>(
    result.sourceText || result.origin.url ? 'rewrite' : 'response',
  );
  const [kind, setKind] = useState<VoiceKind>(() => {
    if (form !== 'rewrite') return 'biaslens';
    if (defaultLens && defaultLens !== 'neutral') return 'perspective';
    return 'neutral';
  });
  const [axes, setAxes] = useState<PerspectiveId[]>(() =>
    defaultLens && defaultLens !== 'neutral' ? [defaultLens] : [],
  );
  const [customPremise, setCustomPremise] = useState('');
  const [outlet, setOutlet] = useState<StylePresetId | '__other__'>('weltwoche');
  const [customOutlet, setCustomOutlet] = useState('');
  const [customOutletQid, setCustomOutletQid] = useState<string | null>(null);
  const [person, setPerson] = useState('');
  const [personQid, setPersonQid] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [length, setLength] = useState<RewriteLength>('short');
  const [error, setError] = useState<string | null>(null);
  const [rewrite, setRewrite] = useState<StudioRewrite | null>(null);
  const [sending, setSending] = useState(false);
  // Which model will write a simulated voice here: the reader's own, if this browser holds one.
  const [ownLabel, setOwnLabel] = useState<string | null>(null);
  useEffect(() => {
    queueMicrotask(() => {
      const own = readOwnModel();
      setOwnLabel(own ? `${own.vendor} · ${own.model}` : null);
    });
  }, []);
  const [investigation, setInvestigation] = useState('');
  const investigationId =
    investigation.match(/investigations\/([a-zA-Z0-9]{8,16})/)?.[1] ??
    (/^[a-zA-Z0-9]{8,16}$/.test(investigation.trim()) ? investigation.trim() : null);

  const writing = useWritingOperation(
    reportId,
    JSON.stringify([
      result.sourceText,
      result.origin.textSha256,
      result.language,
      form,
      kind,
      axes,
      customPremise,
      outlet,
      customOutlet,
      customOutletQid,
      person,
      personQid,
      length,
      investigation,
    ]),
  );
  const busy = writing.busy;

  const voice = (): Voice | null => {
    if (kind === 'perspective') {
      const custom = customPremise.trim();
      if (!axes.length && custom.length < 8) return null;
      return { kind, axes, ...(custom.length >= 8 ? { custom } : {}) };
    }
    if (kind === 'outlet') {
      if (outlet !== '__other__') return { kind, outlet };
      return customOutlet.trim().length >= 2
        ? { kind, outlet: null, name: customOutlet.trim(), qid: customOutletQid }
        : null;
    }
    if (kind === 'person')
      return person.trim().length >= 3 ? { kind, name: person.trim(), qid: personQid } : null;
    return { kind } as Voice;
  };

  const chooseForm = (next: RewriteForm) => {
    setForm(next);
    if (!VOICES_FOR[next].includes(kind)) setKind(VOICES_FOR[next][0]!);
  };

  // A correction, or another voice's answer, goes out with the options as they
  // are: changing them first would make the answer look like a late one.
  // Written elsewhere: the prompt goes out to the reader's own AI app, the answer comes back.
  const [waiting, setWaiting] = useState<string | null>(null);
  const [pasted, setPasted] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const copyPrompt = async () => {
    const chosen = voice();
    if (!chosen) return;
    setError(null);
    try {
      const response = await fetch('/api/rewrite', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          reportId,
          form: 'response',
          voice: chosen,
          length,
          text: result.sourceText,
          exportPrompt: true,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        prompt?: string;
        error?: ApiError & {
          reason?: keyof typeof copy.personErrors;
          candidates?: Candidate[];
        };
      };
      if (!payload.ok || !payload.prompt) {
        if (payload.error?.reason === 'ambiguous') setCandidates(payload.error.candidates ?? []);
        const reason = payload.error?.reason;
        setError(
          reason && reason in copy.personErrors
            ? copy.personErrors[reason]
            : errorText(payload.error, result.language, copy.requestFailed, response.status),
        );
        return;
      }
      await navigator.clipboard.writeText(payload.prompt);
      setPromptCopied(true);
    } catch {
      setError(copy.requestFailed);
    }
  };

  const write = async (
    correction: { rewriteId: string; quote: string; instead: string } | null = null,
    other: Voice | null = null,
    supplied: string | null = null,
  ) => {
    const chosen = other ?? voice();
    if (!chosen || writing.isBusy()) return;
    setError(null);
    setCandidates([]);
    await writing.run(
      async ({ signal }) => {
        const payload = (await requestRewrite(
          {
            reportId,
            form: other && !correction ? 'response' : form,
            voice: chosen,
            length: other && !correction ? 'full' : length,
            text: result.sourceText,
            investigationId,
            correction,
            supplied,
            // Read at send time: the key lives in this browser and nowhere in the page's state.
            ownModel: readOwnModel(),
          },
          {
            signal,
            onWait: (state) => setWaiting(waitMessage(copy, state)),
          },
        )
          .then(({ payload }) => payload)
          .catch((error: unknown) => {
            if (error instanceof DOMException && error.name === 'AbortError') throw error;
            throw new Error(copy.requestFailed);
          })
          .finally(() => setWaiting(null))) as {
          ok?: boolean;
          rewrite?: StudioRewrite;
          error?: ApiError & {
            reason?: keyof typeof copy.personErrors | 'refused';
            candidates?: Candidate[];
            problems?: string[];
          };
        };
        return payload;
      },
      (payload) => {
        if (!payload.ok || !payload.rewrite) {
          const reason = payload.error?.reason;
          if (reason === 'refused') {
            // Not a failure: the reader's text needs changes, and these are the passages.
            setProblems(payload.error?.problems ?? []);
            return;
          }
          if (reason === 'ambiguous') setCandidates(payload.error?.candidates ?? []);
          setError(
            reason && reason in copy.personErrors
              ? copy.personErrors[reason]
              : errorText(payload.error, result.language, copy.personErrors.lookup_failed),
          );
          return;
        }
        setRewrite(payload.rewrite);
        setProblems([]);
        setSending(false);
      },
      copy.optionsChanged,
    );
  };

  return (
    <section id="report-studio" className={styles.studio} aria-labelledby="studio-heading">
      <h3 id="studio-heading">{copy.title}</h3>
      <p className={styles.muted}>{copy.intro}</p>

      {!rewrite && (
        <>
          <div className={styles.segmented} role="group" aria-label={copy.formLabel}>
            {(['rewrite', 'response'] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={form === item}
                onClick={() => chooseForm(item)}
              >
                {copy.forms[item]}
              </button>
            ))}
          </div>

          <fieldset className={styles.fieldset}>
            <legend>{copy.voiceLabel}</legend>
            <div className={styles.voices}>
              {VOICES_FOR[form].map((item) => (
                <button
                  key={item}
                  type="button"
                  className={styles.voice}
                  aria-pressed={kind === item}
                  onClick={() => setKind(item)}
                >
                  {copy.voices[item]}
                </button>
              ))}
            </div>
          </fieldset>

          {kind === 'perspective' && (
            <fieldset className={styles.fieldset}>
              <legend>{copy.axesLabel}</legend>
              {aiLenses && (
                <div className={styles.axes}>
                  {AI_LENSES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={styles.voice}
                      aria-pressed={customPremise === localized(item.premise, result.language)}
                      onClick={() => {
                        setAxes([]);
                        setCustomPremise(localized(item.premise, result.language));
                      }}
                    >
                      {localized(item.label, result.language)}
                    </button>
                  ))}
                </div>
              )}
              <div className={styles.axes}>
                {PERSPECTIVES.map((item) => (
                  <label key={item.id} className={styles.axis}>
                    <input
                      type="checkbox"
                      checked={axes.includes(item.id)}
                      disabled={!axes.includes(item.id) && axes.length >= 2}
                      onChange={(event) =>
                        setAxes((current) =>
                          event.target.checked
                            ? [...current, item.id]
                            : current.filter((axis) => axis !== item.id),
                        )
                      }
                    />
                    <span>
                      <strong>{localized(item.label, result.language)}</strong>
                      <span>{localized(item.premise, result.language)}</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className={styles.field}>
                <label htmlFor="studio-custom-premise">{copy.customPremiseLabel}</label>
                <input
                  id="studio-custom-premise"
                  className="bb-control"
                  value={customPremise}
                  maxLength={240}
                  placeholder={copy.customPremisePlaceholder}
                  onChange={(event) => setCustomPremise(event.target.value)}
                />
                <p className={styles.hint}>{copy.customPremiseHint}</p>
              </div>
            </fieldset>
          )}

          {kind === 'outlet' && (
            <div className={styles.field}>
              <label htmlFor="studio-outlet">{copy.outletLabel}</label>
              <select
                id="studio-outlet"
                className="bb-control"
                value={outlet}
                onChange={(event) => {
                  setOutlet(event.target.value as StylePresetId | '__other__');
                  setCandidates([]);
                }}
              >
                {STYLE_PRESETS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
                <option value="__other__">{copy.otherOutlet}</option>
              </select>
              {outlet === '__other__' && (
                <>
                  <label htmlFor="studio-custom-outlet">{copy.customOutletLabel}</label>
                  <input
                    id="studio-custom-outlet"
                    className="bb-control"
                    value={customOutlet}
                    maxLength={120}
                    placeholder={copy.customOutletPlaceholder}
                    onChange={(event) => {
                      setCustomOutlet(event.target.value);
                      setCustomOutletQid(null);
                    }}
                  />
                  <p className={styles.hint}>{copy.customOutletHint}</p>
                  {candidates.length > 0 && (
                    <div className={styles.candidates} role="group" aria-label={copy.pickPerson}>
                      <p>{copy.pickPerson}</p>
                      {candidates.map((candidate) => (
                        <button
                          key={candidate.qid}
                          type="button"
                          aria-pressed={customOutletQid === candidate.qid}
                          onClick={() => {
                            setCustomOutletQid(candidate.qid);
                            setCustomOutlet(candidate.label);
                            setError(null);
                          }}
                        >
                          <strong>{candidate.label}</strong>
                          {candidate.description && <span>{candidate.description}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {kind === 'person' && (
            <div className={styles.field}>
              <label htmlFor="studio-person">{copy.personLabel}</label>
              <input
                id="studio-person"
                className="bb-control"
                value={person}
                maxLength={80}
                placeholder={copy.personPlaceholder}
                onChange={(event) => {
                  setPerson(event.target.value);
                  setPersonQid(null);
                }}
              />
              <p className={styles.hint}>{copy.personHint}</p>
              <p className={styles.hint}>
                {ownLabel ? copy.model.own(ownLabel) : copy.model.free}{' '}
                <a href="/settings#own-model">{ownLabel ? copy.model.change : copy.model.add}</a>
              </p>
              {candidates.length > 0 && (
                <div className={styles.candidates} role="group" aria-label={copy.pickPerson}>
                  <p>{copy.pickPerson}</p>
                  {candidates.map((candidate) => (
                    <button
                      key={candidate.qid}
                      type="button"
                      aria-pressed={personQid === candidate.qid}
                      onClick={() => {
                        setPersonQid(candidate.qid);
                        setPerson(candidate.label);
                        setError(null);
                      }}
                    >
                      <strong>{candidate.label}</strong>
                      {candidate.description && <span>{candidate.description}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="studio-investigation">{copy.investigationLabel}</label>
            <input
              id="studio-investigation"
              className="bb-control"
              value={investigation}
              maxLength={300}
              placeholder={`https://${BRAND.domain}/investigations/…`}
              onChange={(event) => setInvestigation(event.target.value)}
            />
            <p className={styles.hint}>{copy.investigationHint}</p>
          </div>

          <div className={styles.segmented} role="group" aria-label={copy.lengthLabel}>
            {REWRITE_LENGTHS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={length === item}
                onClick={() => setLength(item)}
              >
                {copy.lengths[item]}
              </button>
            ))}
          </div>

          {(error || writing.error) && (
            <p role="alert" className={styles.error}>
              {error || writing.error}
            </p>
          )}
          {busy && (
            <div>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                onClick={() => {
                  writing.cancel();
                  setError(null);
                }}
              >
                {copy.stopWaiting}
              </button>
              <p className={styles.hint}>{copy.stoppingHint}</p>
            </div>
          )}
          <button
            type="button"
            className="bb-button bb-button--secondary"
            disabled={busy || !voice()}
            onClick={() => void write()}
          >
            {busy ? copy.writing : copy.write}
          </button>
          {kind === 'person' && form === 'response' && (
            <details className={styles.ownApp}>
              <summary>{copy.ownApp.summary}</summary>
              <p className={styles.hint}>{copy.ownApp.intro}</p>
              <p className={styles.step}>{copy.ownApp.step1}</p>
              <div className={styles.ownAppRow}>
                <button
                  type="button"
                  className="bb-button bb-button--secondary"
                  disabled={!voice()}
                  onClick={() => void copyPrompt()}
                >
                  {copy.ownApp.copyPrompt}
                </button>
                {OWN_APPS.map((app) => (
                  <a key={app.name} href={app.url} target="_blank" rel="noreferrer">
                    {copy.ownApp.openIn(app.name)}
                  </a>
                ))}
              </div>
              <p role="status" className={styles.hint}>
                {promptCopied ? copy.ownApp.copied : ''}
              </p>
              <p className={styles.step}>{copy.ownApp.step2}</p>
              <DictationField
                label={copy.ownApp.pasteLabel}
                value={pasted}
                onValueChange={(value) => {
                  setPasted(value);
                  setProblems([]);
                }}
                maxLength={14000}
                rows={8}
                placeholder={copy.ownApp.pastePlaceholder}
                voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
              />
              {problems.length > 0 && (
                <div role="alert" className={styles.error}>
                  <p>{copy.ownApp.refused}</p>
                  <ul>
                    {problems.map((problem) => (
                      <li key={problem}>{problem}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className={styles.step}>{copy.ownApp.step3}</p>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                disabled={busy || !voice() || pasted.trim().length < 200}
                onClick={() => void write(null, null, pasted)}
              >
                {busy ? copy.ownApp.checking : copy.ownApp.publish}
              </button>
            </details>
          )}
        </>
      )}

      {rewrite && (
        <>
          <RewriteResultView
            rewrite={rewrite}
            original={result.sourceText}
            articleTitle={result.report.title}
            language={writingLanguage(result.language, result.origin.url)}
            busy={busy}
            onCorrect={
              rewrite.voice?.kind === 'person'
                ? (note, instead) =>
                    void write({ rewriteId: rewrite.id, quote: note.quote, instead }, rewrite.voice)
                : undefined
            }
            onAsk={(other) => void write(null, { kind: 'person', name: other.name, qid: null })}
          />
          {busy && (
            <p className={styles.hint} aria-live="polite">
              {waiting ?? copy.writing}
            </p>
          )}
          {(error || writing.error) && (
            <p role="alert" className={styles.error}>
              {error || writing.error}
            </p>
          )}
          <div className={styles.twoCells}>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={() => setSending(true)}
            >
              {copy.send}
            </button>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={() => setRewrite(null)}
            >
              {copy.again}
            </button>
          </div>
          {sending && (
            <ReplyComposer
              reportId={reportId}
              result={result}
              rewrite={{ id: rewrite.id, label: rewrite.label, title: rewrite.title }}
            />
          )}
        </>
      )}
    </section>
  );
}
