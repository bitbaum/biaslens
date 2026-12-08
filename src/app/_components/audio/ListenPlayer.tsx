'use client';

import { useEffect, useRef, useState } from 'react';

import type { OutputLanguage } from '@/lib/config/languages';
import { rewriteCopy } from '@/lib/config/rewrite-copy';

import styles from './listen.module.css';

export interface ListenTurn {
  id: string;
  speaker: string;
  title?: string | null;
  text: string;
}

const SPEECH_LOCALE: Record<OutputLanguage, string> = {
  en: 'en-US',
  de: 'de-DE',
  'de-CH': 'de-CH',
  fr: 'fr-FR',
  ru: 'ru-RU',
};

function pickVoiceForSpeaker(
  voices: SpeechSynthesisVoice[],
  lang: string,
  speakerIndex: number,
): SpeechSynthesisVoice | null {
  const prefix = lang.slice(0, 2).toLowerCase();
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (!matching.length) return null;
  return matching[speakerIndex % matching.length] ?? null;
}

/**
 * Client-side turn-by-turn audio playback for debates and studio rewrites using
 * the browser's Speech Synthesis API. Assigns distinct voices/pitches per
 * speaker so multi-voice threads play back like a mini-podcast.
 */
export function ListenPlayer({
  turns,
  language,
  label,
}: {
  turns: ListenTurn[];
  language: OutputLanguage;
  label?: string;
}) {
  const copy = rewriteCopy(language);
  const [state, setState] = useState<'idle' | 'playing' | 'paused' | 'unsupported'>('idle');
  const [turnIndex, setTurnIndex] = useState(0);
  const runIdRef = useRef(0);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!turns.length) return null;

  const speakerOrder = [...new Set(turns.map((t) => t.speaker))];

  const speakTurn = (idx: number, runId: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setState('unsupported');
      return;
    }
    if (idx >= turns.length) {
      setState('idle');
      setTurnIndex(0);
      return;
    }
    const turn = turns[idx]!;
    const synth = window.speechSynthesis;
    const lang = SPEECH_LOCALE[language];
    const spokenParts = [turns.length > 1 ? turn.speaker : '', turn.title ?? '', turn.text].filter(
      Boolean,
    );
    const utterance = new SpeechSynthesisUtterance(spokenParts.join('. '));
    utterance.lang = lang;
    const spIndex = Math.max(0, speakerOrder.indexOf(turn.speaker));
    const voice = pickVoiceForSpeaker(synth.getVoices(), lang, spIndex);
    if (voice) utterance.voice = voice;
    utterance.pitch = spIndex % 2 === 0 ? 1 : 0.93;

    utterance.onend = () => {
      if (runIdRef.current !== runId) return;
      if (idx + 1 < turns.length) {
        setTurnIndex(idx + 1);
        speakTurn(idx + 1, runId);
      } else {
        setState('idle');
        setTurnIndex(0);
      }
    };
    utterance.onerror = () => {
      if (runIdRef.current !== runId) return;
      setState('idle');
    };

    setTurnIndex(idx);
    setState('playing');
    synth.cancel();
    synth.speak(utterance);
  };

  const start = (idx = 0) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setState('unsupported');
      return;
    }
    const nextRun = runIdRef.current + 1;
    runIdRef.current = nextRun;
    speakTurn(idx, nextRun);
  };

  const pauseOrResume = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (state === 'playing') {
      synth.pause();
      setState('paused');
    } else if (state === 'paused') {
      synth.resume();
      setState('playing');
    }
  };

  const stop = () => {
    runIdRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setState('idle');
    setTurnIndex(0);
  };

  const activeTurn = turns[turnIndex];

  return (
    <div className={styles.bar}>
      {state === 'idle' || state === 'unsupported' ? (
        <button type="button" className="bb-button bb-button--secondary" onClick={() => start(0)}>
          {label ?? (turns.length > 1 ? copy.listenDebate : copy.listen)}
        </button>
      ) : (
        <>
          <button type="button" className="bb-button bb-button--secondary" onClick={pauseOrResume}>
            {state === 'playing' ? copy.listenPause : copy.listenResume}
          </button>
          {turns.length > 1 && turnIndex + 1 < turns.length && (
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={() => start(turnIndex + 1)}
            >
              {copy.listenNext}
            </button>
          )}
          <button type="button" className="bb-button bb-button--secondary" onClick={stop}>
            {copy.listenStop}
          </button>
          {activeTurn && (
            <p className={styles.status} role="status" aria-live="polite">
              {copy.listenSpeaking(activeTurn.speaker, turnIndex + 1, turns.length)}
            </p>
          )}
        </>
      )}
      {state === 'unsupported' && (
        <p className={styles.status} role="status">
          {copy.listenUnsupported}
        </p>
      )}
    </div>
  );
}
