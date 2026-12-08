'use client';

import { ChatStarters, ChatThread, Composer, type ChatMessageData } from '@bitbaum/chatkit/react';
import { useRef, useState } from 'react';

import { ModelCredit } from '@/app/_components/models/ModelCredit';
import { errorText, type ApiError } from '@/lib/client/api-error';
import { BRAND } from '@/lib/config/brand';
import { OUTPUT_LANGUAGES, type OutputLanguage } from '@/lib/config/languages';
import { reportCopy } from '@/lib/config/report-copy';

import styles from './analyze.module.css';

/**
 * Questions about the examined text, answered from it. Every word is in the
 * report's language, like the reading above it: the report's own questions
 * are offered first, then the general ones in the same language.
 */
export function ArticleConversation({
  sourceText,
  sourceDigest,
  title,
  outputLanguage,
  starters = [],
}: {
  /** Questions this article raises (the report's own), offered as one tap. */
  starters?: string[];
  sourceText: string;
  sourceDigest: string;
  title: string;
  outputLanguage: OutputLanguage;
}) {
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [quotes, setQuotes] = useState<Record<string, string>>({});
  const [models, setModels] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const copy = reportCopy(outputLanguage).askBox;

  async function ask(question: string) {
    if (sending || !question.trim()) return false;
    setError('');
    setSending(true);
    const userMessage: ChatMessageData = {
      id: crypto.randomUUID(),
      role: 'user',
      content: question.trim(),
    };
    setMessages((current) => [...current, userMessage]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch('/api/article-chat', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: question.trim(),
          text: sourceText,
          sourceDigest,
          outputLanguage,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        answer?: string;
        sourceQuote?: string | null;
        modelId?: string | null;
        error?: ApiError;
      };
      if (!response.ok || !payload.ok || !payload.answer) {
        setMessages((current) => current.filter((message) => message.id !== userMessage.id));
        setDraft(question.trim());
        setError(errorText(payload.error, outputLanguage, copy.failed, response.status));
        return false;
      }
      const answerId = crypto.randomUUID();
      const answer: ChatMessageData = {
        id: answerId,
        role: 'assistant',
        content: payload.answer,
        speaker: { id: 'biaslens', name: `${BRAND.name}` },
      };
      setMessages((current) => [...current, answer]);
      if (payload.sourceQuote)
        setQuotes((current) => ({ ...current, [answerId]: payload.sourceQuote! }));
      if (payload.modelId) setModels((current) => ({ ...current, [answerId]: payload.modelId! }));
      return true;
    } catch {
      setMessages((current) => current.filter((message) => message.id !== userMessage.id));
      setDraft(question.trim());
      setError(controller.signal.aborted ? copy.stopped : copy.unreachable);
      return false;
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={styles.conversation} aria-label={copy.title}>
      <p className={styles.conversationIntro}>{copy.intro}</p>
      <div className={styles.conversationThread}>
        <ChatThread
          messages={messages}
          live={sending ? { status: copy.live } : null}
          renderFooter={(message) => {
            const quote = quotes[message.id];
            const modelId = models[message.id];
            if (!quote && !modelId) return null;
            return (
              <>
                {quote && (
                  <blockquote className={styles.chatQuote}>
                    <p>{quote}</p>
                    <cite>{copy.passageFrom(title)}</cite>
                  </blockquote>
                )}
                {modelId && (
                  <p className={styles.conversationNote}>
                    <ModelCredit modelId={modelId} />
                  </p>
                )}
              </>
            );
          }}
          empty={
            <ChatStarters
              title={copy.startersTitle}
              starters={[
                ...starters,
                copy.starters.main,
                copy.starters.assumption,
                copy.starters.challenge,
              ].slice(0, 4)}
              onPick={(question) => void ask(question)}
            />
          }
        />
      </div>
      {error && (
        <p className={styles.conversationError} role="alert">
          {error}
        </p>
      )}
      <Composer
        onSend={(text) => ask(text)}
        placeholder={copy.placeholder}
        ariaLabel={copy.placeholder}
        sending={sending}
        onStop={() => abortRef.current?.abort()}
        value={draft}
        onValueChange={setDraft}
        attach={false}
        // Speaking works on every browser: where the browser cannot listen,
        // chatkit records and /api/transcribe writes it down.
        voice={{ transcribeUrl: '/api/transcribe' }}
        labels={{ send: copy.send, stop: copy.stop }}
      />
      <p className={styles.conversationNote}>{copy.note(OUTPUT_LANGUAGES[outputLanguage].label)}</p>
    </section>
  );
}
