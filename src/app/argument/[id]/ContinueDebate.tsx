'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { errorText, type ApiError } from '@/lib/client/api-error';
import { requestRewrite } from '@/lib/client/rewrite-request';
import type { OutputLanguage } from '@/lib/config/languages';
import type { Voice } from '@/lib/config/rewrite-modes';
import { STYLE_PRESETS } from '@/lib/config/style-presets';
import { whoCopy } from '@/lib/config/who-copy';

import styles from '../../who/who.module.css';

type VoiceKindChoice = 'person' | 'outlet';
type Candidate = { qid: string; label: string; description: string | null };

export interface TurnOption {
  id: string;
  speaker: string;
  title: string;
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
 * Lets a reader extend an existing /argument/[id] thread by adding another
 * public figure or media outlet answering any turn above.
 */
export function ContinueDebate({
  reportId,
  turns,
  language,
}: {
  reportId: string;
  turns: TurnOption[];
  language: OutputLanguage;
}) {
  const router = useRouter();
  const who = whoCopy(language);
  const copy = who.debate;

  const [replyTo, setReplyTo] = useState(turns[turns.length - 1]?.id ?? '');
  const [kind, setKind] = useState<VoiceKindChoice>('person');
  const [name, setName] = useState('');
  const [qid, setQid] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!turns.length) return null;

  const submit = async (overrideQid?: string | null) => {
    const trimmed = name.trim();
    if (trimmed.length < 2 || busy) return;
    setBusy(true);
    setError(null);
    setCandidates([]);
    try {
      const voice = buildVoice(kind, trimmed, overrideQid ?? qid);
      const { payload, status } = await requestRewrite({
        reportId,
        form: 'response',
        voice,
        length: 'full',
        inReplyTo: replyTo || turns[turns.length - 1]!.id,
      });
      const res = payload as {
        ok?: boolean;
        rewrite?: { id?: string };
        error?: ApiError & { reason?: string; candidates?: Candidate[] };
      };
      if (!res.ok || !res.rewrite?.id) {
        if (res.error?.reason === 'ambiguous' && res.error.candidates?.length) {
          setCandidates(res.error.candidates);
        }
        setError(errorText(res.error, language, who.find.makeFailed, status));
        return;
      }
      setName('');
      setQid(null);
      router.refresh();
    } catch {
      setError(who.find.unreachable);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.section} aria-labelledby="continue-debate-title">
      <h2 id="continue-debate-title">{copy.addTitle}</h2>
      <p className={styles.note}>{copy.addIntro}</p>
      <div className={styles.debateGrid}>
        <label className={styles.field}>
          <span>{copy.replyToLabel}</span>
          <select
            className="bb-control"
            value={replyTo}
            onChange={(e) => setReplyTo(e.target.value)}
            disabled={busy}
          >
            {turns.map((turn) => (
              <option key={turn.id} value={turn.id}>
                {turn.speaker} — {turn.title}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.field}>
          <label htmlFor="continue-voice">{copy.voiceLabel}</label>
          <div className={styles.row}>
            <select
              aria-label={copy.voiceLabel}
              className="bb-control"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as VoiceKindChoice);
                setQid(null);
                setCandidates([]);
              }}
              disabled={busy}
            >
              <option value="person">{who.kind.person}</option>
              <option value="outlet">{who.kind.outlet}</option>
            </select>
            <input
              id="continue-voice"
              type="text"
              className="bb-control"
              value={name}
              maxLength={120}
              placeholder={copy.voicePlaceholder}
              onChange={(e) => {
                setName(e.target.value);
                setQid(null);
                setCandidates([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void submit();
                }
              }}
              disabled={busy}
            />
          </div>
        </div>
      </div>
      {candidates.length > 0 && (
        <ul className={styles.list}>
          {candidates.map((cand) => (
            <li key={cand.qid} className={styles.item}>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                onClick={() => {
                  setName(cand.label);
                  setQid(cand.qid);
                  setCandidates([]);
                  void submit(cand.qid);
                }}
              >
                {cand.label}
                {cand.description ? ` — ${cand.description}` : ''}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p>
        <button
          type="button"
          className="bb-button bb-button--primary"
          disabled={busy || name.trim().length < 2}
          onClick={() => void submit()}
        >
          {busy ? copy.adding(name.trim() || '…') : copy.addSubmit}
        </button>
      </p>
      {error && (
        <p className={styles.meta} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
