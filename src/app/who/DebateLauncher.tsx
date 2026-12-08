'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useAnalysis } from '@/app/analyze/useAnalysis';
import { errorText, type ApiError } from '@/lib/client/api-error';
import { requestRewrite } from '@/lib/client/rewrite-request';
import type { OutputLanguage } from '@/lib/config/languages';
import type { Voice } from '@/lib/config/rewrite-modes';
import { STYLE_PRESETS } from '@/lib/config/style-presets';
import { whoCopy } from '@/lib/config/who-copy';

import styles from './who.module.css';

type VoiceKindChoice = 'person' | 'outlet';
type Candidate = { qid: string; label: string; description: string | null };

export interface DebateHeadline {
  title: string;
  link: string;
  source: string;
}

function buildVoice(kind: VoiceKindChoice, rawName: string, qid: string | null): Voice {
  const name = rawName.trim();
  if (kind === 'outlet') {
    const lower = name.toLowerCase();
    const preset = STYLE_PRESETS.find(
      (item) => item.id === lower || item.name.toLowerCase() === lower,
    );
    if (preset) return { kind: 'outlet', outlet: preset.id };
    return { kind: 'outlet', outlet: null, name, qid };
  }
  return { kind: 'person', name, qid };
}

/**
 * Direct two-voice debate launcher on /who: choose any two public people or
 * media outlets plus a headline or article URL to produce a shareable
 * /argument/[id] thread.
 */
export function DebateLauncher({
  headlines,
  language,
}: {
  headlines: DebateHeadline[];
  language: OutputLanguage;
}) {
  const router = useRouter();
  const analysis = useAnalysis();
  const who = whoCopy(language);
  const copy = who.debate;

  const [kindA, setKindA] = useState<VoiceKindChoice>('person');
  const [nameA, setNameA] = useState('');
  const [qidA, setQidA] = useState<string | null>(null);
  const [candidatesA, setCandidatesA] = useState<Candidate[]>([]);

  const [kindB, setKindB] = useState<VoiceKindChoice>('person');
  const [nameB, setNameB] = useState('');
  const [qidB, setQidB] = useState<string | null>(null);
  const [candidatesB, setCandidatesB] = useState<Candidate[]>([]);

  const [selectedHeadline, setSelectedHeadline] = useState(headlines[0]?.link ?? '');
  const [customUrl, setCustomUrl] = useState('');
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const targetUrl = customUrl.trim() || selectedHeadline;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setCandidatesA([]);
    setCandidatesB([]);

    const a = nameA.trim();
    const b = nameB.trim();
    if (a.length < 2 || b.length < 2) {
      setError(copy.sameVoice);
      return;
    }
    if (kindA === kindB && a.toLowerCase() === b.toLowerCase()) {
      setError(copy.sameVoice);
      return;
    }
    if (!targetUrl) {
      setError(copy.needSource);
      return;
    }

    setBusy(true);
    try {
      setStep(copy.stepAnalyzing);
      const report = await analysis.run({ url: targetUrl, outputLanguage: language });
      const reportId = report?.saved?.id;
      if (!reportId) {
        setError(errorText(analysis.error, language, who.find.searchFailed, 500));
        return;
      }

      setStep(copy.stepFirst(a));
      const voiceA = buildVoice(kindA, a, qidA);
      const first = await requestRewrite({
        reportId,
        form: 'response',
        voice: voiceA,
        length: 'short',
        language,
      });
      if (!first.payload.ok || !first.payload.rewrite?.id) {
        if (first.payload.error?.reason === 'ambiguous') {
          setCandidatesA((first.payload.error.candidates as Candidate[] | undefined) ?? []);
        }
        setError(
          errorText(
            first.payload.error as ApiError | undefined,
            language,
            who.find.searchFailed,
            first.status,
          ),
        );
        return;
      }

      const firstId = first.payload.rewrite.id;
      setStep(copy.stepSecond(b));
      const voiceB = buildVoice(kindB, b, qidB);
      const second = await requestRewrite({
        reportId,
        form: 'response',
        voice: voiceB,
        length: 'short',
        language,
        inReplyTo: firstId,
      });
      if (!second.payload.ok || !second.payload.rewrite?.id) {
        if (second.payload.error?.reason === 'ambiguous') {
          setCandidatesB((second.payload.error.candidates as Candidate[] | undefined) ?? []);
        }
        setError(
          errorText(
            second.payload.error as ApiError | undefined,
            language,
            who.find.searchFailed,
            second.status,
          ),
        );
        return;
      }

      router.push(`/argument/${firstId}`);
    } finally {
      setBusy(false);
      setStep(null);
    }
  };

  return (
    <section className={styles.section} aria-labelledby="debate-launcher-title">
      <h2 id="debate-launcher-title">{copy.title}</h2>
      <p className={styles.note}>{copy.intro}</p>
      <form className={styles.find} onSubmit={(event) => void submit(event)}>
        <div className="bb-choice-row" role="group" aria-label={copy.voiceALabel}>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            aria-pressed={kindA === 'person'}
            onClick={() => {
              setKindA('person');
              setQidA(null);
              setCandidatesA([]);
            }}
          >
            {who.kind.person}
          </button>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            aria-pressed={kindA === 'outlet'}
            onClick={() => {
              setKindA('outlet');
              setQidA(null);
              setCandidatesA([]);
            }}
          >
            {who.kind.outlet}
          </button>
        </div>
        <label htmlFor="debate-voice-a">{copy.voiceALabel}</label>
        <input
          id="debate-voice-a"
          className="bb-control"
          value={nameA}
          maxLength={120}
          placeholder={copy.voiceAPlaceholder}
          onChange={(event) => {
            setNameA(event.target.value);
            setQidA(null);
          }}
        />
        {candidatesA.length > 0 && (
          <ul className={styles.list}>
            {candidatesA.map((candidate) => (
              <li key={candidate.qid} className={styles.item}>
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    setQidA(candidate.qid);
                    setNameA(candidate.label);
                    setCandidatesA([]);
                    setError(null);
                  }}
                >
                  {candidate.label}
                  {candidate.description ? ` — ${candidate.description}` : ''}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="bb-choice-row" role="group" aria-label={copy.voiceBLabel}>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            aria-pressed={kindB === 'person'}
            onClick={() => {
              setKindB('person');
              setQidB(null);
              setCandidatesB([]);
            }}
          >
            {who.kind.person}
          </button>
          <button
            type="button"
            className="bb-button bb-button--secondary"
            aria-pressed={kindB === 'outlet'}
            onClick={() => {
              setKindB('outlet');
              setQidB(null);
              setCandidatesB([]);
            }}
          >
            {who.kind.outlet}
          </button>
        </div>
        <label htmlFor="debate-voice-b">{copy.voiceBLabel}</label>
        <input
          id="debate-voice-b"
          className="bb-control"
          value={nameB}
          maxLength={120}
          placeholder={copy.voiceBPlaceholder}
          onChange={(event) => {
            setNameB(event.target.value);
            setQidB(null);
          }}
        />
        {candidatesB.length > 0 && (
          <ul className={styles.list}>
            {candidatesB.map((candidate) => (
              <li key={candidate.qid} className={styles.item}>
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    setQidB(candidate.qid);
                    setNameB(candidate.label);
                    setCandidatesB([]);
                    setError(null);
                  }}
                >
                  {candidate.label}
                  {candidate.description ? ` — ${candidate.description}` : ''}
                </button>
              </li>
            ))}
          </ul>
        )}

        {headlines.length > 0 && (
          <>
            <label htmlFor="debate-headline">{copy.headlineLabel}</label>
            <select
              id="debate-headline"
              className="bb-control"
              value={selectedHeadline}
              onChange={(event) => setSelectedHeadline(event.target.value)}
            >
              {headlines.map((item) => (
                <option key={item.link} value={item.link}>
                  {item.source}: {item.title}
                </option>
              ))}
              <option value="">{copy.headlineNone}</option>
            </select>
          </>
        )}

        <label htmlFor="debate-url">{copy.urlLabel}</label>
        <input
          id="debate-url"
          type="url"
          className="bb-control"
          value={customUrl}
          placeholder={copy.urlPlaceholder}
          onChange={(event) => setCustomUrl(event.target.value)}
        />

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {step && (
          <p role="status" className={styles.meta}>
            {step}
          </p>
        )}

        <div>
          <button
            type="submit"
            className="bb-button bb-button--secondary"
            disabled={busy || nameA.trim().length < 2 || nameB.trim().length < 2 || !targetUrl}
          >
            {copy.start}
          </button>
        </div>
      </form>
    </section>
  );
}
