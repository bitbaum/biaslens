'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DictationField } from '@bitbaum/chatkit/react';

import { authClient } from '@/lib/auth-client';
import { firstPersonCopy, accountLabels } from '@/lib/config/first-person-copy';
import type { OutputLanguage } from '@/lib/config/languages';
import { ROUTES } from '@/lib/config/routes';
import {
  accountSegments,
  composeAccount,
  EMPTY_ACCOUNT,
  ITEM_KINDS,
  MAX_DOCUMENTS,
  withRedactedDocument,
  type FirstPersonAccount,
  type ItemKind,
} from '@/lib/first-person/account';
import {
  CHECK_CATEGORIES,
  checkAccount,
  checkCount,
  mergeModelFindings,
  replaceNameInAccount,
  type CheckResult,
  type ModelNames,
} from '@/lib/first-person/check';
import { zurichTime } from '@/lib/format-time';
import { WRITING_LIMITS, type WritingStatus } from '@/lib/writing/input';

import writeStyles from '../write.module.css';
import { Redactor } from './Redactor';
import styles from './first-person.module.css';

export interface SavedAccount {
  id: string;
  account: FirstPersonAccount;
  savedAt: string;
}

const storageKey = (userId: string | null, id: string | null) =>
  `biaslens:what-happened:${id ?? 'new'}:${userId ?? 'anon'}`;

const aiKey = (userId: string) => `biaslens:what-happened:ai-check:${userId}`;

const signInHere = () =>
  '/sign-in?next=' + encodeURIComponent(window.location.pathname + window.location.search);

type Gender = 'man' | 'woman' | 'person';

/**
 * "Write about what happened to me": four blocks, a check that informs
 * before publishing, and a publish button that only a ticked confirmation
 * opens. There is no form and no keyboard shortcut here, so nothing but
 * that button publishes.
 */
export function FirstPersonComposer({
  language,
  user,
  saved,
}: {
  language: OutputLanguage;
  user: { id: string; name: string } | null;
  saved: SavedAccount | null;
}) {
  const c = firstPersonCopy(language);
  const labels = useMemo(() => accountLabels(language), [language]);
  const router = useRouter();
  const [id, setId] = useState<string | null>(saved?.id ?? null);
  const [account, setAccount] = useState<FirstPersonAccount>(saved?.account ?? EMPTY_ACCOUNT);
  const [savedAt, setSavedAt] = useState<string | null>(saved?.savedAt ?? null);
  const [busy, setBusy] = useState<WritingStatus | null>(null);
  const [problem, setProblem] = useState('');
  const [redacting, setRedacting] = useState(false);
  const [penName, setPenName] = useState('');
  const [check, setCheck] = useState<{ for: string; result: CheckResult } | null>(null);
  const [asking, setAsking] = useState(false);
  // Off unless this writer turned it on; remembered per writer in this browser.
  const [aiCheck, setAiCheck] = useState(false);
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null);
  const [replaced, setReplaced] = useState<string | null>(null);
  const published = useRef(false);
  const key = storageKey(user?.id ?? null, id);

  const snapshot = JSON.stringify(account);
  const stale = !!check && check.for !== snapshot;
  const confirmed = confirmedFor === snapshot;
  const needsName = !!user && !user.name.trim();
  const ready =
    account.title.trim().length > 0 &&
    account.happened.trim().length > 0 &&
    !busy &&
    (!needsName || penName.trim().length > 0);
  const canPublish = ready && !!check && !stale && !asking && confirmed;

  // A new account picks up what this browser kept; a saved draft is the account's own copy.
  useEffect(() => {
    if (saved) return;
    queueMicrotask(() => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) setAccount({ ...EMPTY_ACCOUNT, ...(JSON.parse(raw) as FirstPersonAccount) });
      } catch {
        /* blocked or unreadable storage: start empty */
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => {
      try {
        setAiCheck(localStorage.getItem(aiKey(user.id)) === 'on');
      } catch {
        /* blocked storage: stays off */
      }
    });
  }, [user]);

  const toggleAi = (on: boolean) => {
    setAiCheck(on);
    if (!user) return;
    try {
      if (on) localStorage.setItem(aiKey(user.id), 'on');
      else localStorage.removeItem(aiKey(user.id));
    } catch {
      /* storage blocked: applies to this visit only */
    }
  };

  // Keep the account in this browser as it is written.
  useEffect(() => {
    if (published.current) return;
    const handle = window.setTimeout(() => {
      try {
        if (snapshot === JSON.stringify(EMPTY_ACCOUNT)) localStorage.removeItem(key);
        else localStorage.setItem(key, snapshot);
      } catch {
        /* storage blocked: the text is still on the page */
      }
    }, 600);
    return () => window.clearTimeout(handle);
  }, [snapshot, key]);

  const patch = (next: Partial<FirstPersonAccount>) => {
    setReplaced(null);
    setAccount((current) => ({ ...current, ...next }));
  };
  const setItem = (index: number, next: Partial<{ kind: ItemKind; text: string }>) =>
    patch({ known: account.known.map((item, i) => (i === index ? { ...item, ...next } : item)) });
  const setDoc = (index: number, next: Partial<{ caption: string; link: string }>) =>
    patch({
      documents: account.documents.map((doc, i) => (i === index ? { ...doc, ...next } : doc)),
    });

  /** Rules at once; a model's names added when it answers, if the text has not changed since. */
  const runCheck = async (target: FirstPersonAccount = account) => {
    const segments = accountSegments(target);
    const forSnapshot = JSON.stringify(target);
    const rules = checkAccount(segments);
    setCheck({ for: forSnapshot, result: rules });
    if (!user || !aiCheck) return;
    setAsking(true);
    try {
      const response = await fetch('/api/writing/what-happened/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ai: true, text: segments.map((s) => s.text).join('\n\n') }),
      });
      if (!response.ok) return;
      const payload = (await response.json()) as { ok?: boolean } & Partial<ModelNames>;
      if (!payload.ok) return;
      const merged = mergeModelFindings(rules, segments, {
        people: payload.people ?? [],
        venues: payload.venues ?? [],
      });
      setCheck((current) =>
        current && current.for === forSnapshot ? { for: forSnapshot, result: merged } : current,
      );
    } catch {
      /* no model: the rules are the check */
    } finally {
      setAsking(false);
    }
  };

  const replaceName = (name: string, gender: Gender) => {
    const words = {
      man: { first: c.aMan, later: c.theMan },
      woman: { first: c.aWoman, later: c.theWoman },
      person: { first: c.aPerson, later: c.thePerson },
    }[gender];
    const next = replaceNameInAccount(account, name, words);
    setAccount(next);
    setReplaced(name);
    void runCheck(next);
  };

  const save = async (status: WritingStatus) => {
    if (!ready) return;
    if (status === 'published' && !canPublish) return;
    if (!user) {
      router.push(signInHere());
      return;
    }
    setBusy(status);
    setProblem('');
    try {
      if (needsName) {
        const { error } = await authClient.updateUser({ name: penName.trim().slice(0, 80) });
        if (error) {
          setProblem(error.message ?? c.saveFailed);
          return;
        }
      }
      const response = await fetch(id ? `/api/writing/${id}` : '/api/writing', {
        method: id ? 'PUT' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: account.title.trim(),
          body: composeAccount(account, labels),
          status,
          respondToId: null,
          sourceUrl: null,
          sourceTitle: null,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        id?: string;
        error?: { message?: string; problems?: string[] };
      };
      if (!payload.ok || !payload.id) {
        setProblem(payload.error?.problems?.join(' ') || payload.error?.message || c.saveFailed);
        return;
      }
      try {
        localStorage.removeItem(key);
      } catch {
        /* storage blocked: nothing was kept */
      }
      if (status === 'published') {
        published.current = true;
        router.push(`/articles/${payload.id}`);
        router.refresh();
        return;
      }
      setId(payload.id);
      setSavedAt(new Date().toISOString());
      // The draft has an address now: a reload opens it here again.
      window.history.replaceState(null, '', `?draft=${payload.id}`);
    } catch {
      setProblem(c.saveFailed);
    } finally {
      setBusy(null);
    }
  };

  const blockName = (block: string) =>
    block === 'title' ? c.titleBlock : (labels[block as keyof typeof labels] as string);
  const kindName: Record<ItemKind, string> = {
    claim: c.kindClaim,
    document: c.kindDocument,
    hearsay: c.kindHearsay,
  };
  const categoryText = {
    people: [c.peopleTitle, c.peopleNote],
    venues: [c.venuesTitle, c.venuesNote],
    proceedings: [c.proceedingsTitle, c.proceedingsNote],
    ownOffences: [c.ownTitle, c.ownNote],
    medical: [c.medicalTitle, c.medicalNote],
    immigration: [c.immigrationTitle, c.immigrationNote],
  } as const;

  return (
    <div className={writeStyles.page}>
      <header className={writeStyles.head}>
        <p className={writeStyles.kicker}>{c.kicker}</p>
        <h1>{c.title}</h1>
        <p className={writeStyles.dek}>{c.dek}</p>
        <p className={writeStyles.meta}>
          <Link href={ROUTES.write}>{c.backToWrite}</Link>
        </p>
      </header>

      <div className={writeStyles.form}>
        <label className={writeStyles.label} htmlFor="fp-title">
          {c.titleLabel}
        </label>
        <DictationField
          id="fp-title"
          ariaLabel={c.titleLabel}
          className={writeStyles.title}
          multiline={false}
          value={account.title}
          onValueChange={(title) => patch({ title })}
          maxLength={WRITING_LIMITS.title}
          placeholder={c.titlePlaceholder}
          inputProps={{ autoComplete: 'off' }}
          disabled={!!busy}
          voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
        />

        <section className={styles.block} aria-labelledby="fp-happened-heading">
          <h2 id="fp-happened-heading">{c.happened}</h2>
          <p className={styles.hint} id="fp-happened-hint">
            {c.happenedHint}
          </p>
          <DictationField
            id="fp-happened"
            ariaLabel={c.happened}
            className={styles.text}
            value={account.happened}
            onValueChange={(happened) => patch({ happened })}
            maxLength={WRITING_LIMITS.body / 2}
            disabled={!!busy}
            voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
          />
        </section>

        <section className={styles.block} aria-labelledby="fp-known-heading">
          <h2 id="fp-known-heading">{c.known}</h2>
          <p className={styles.hint}>{c.knownHint}</p>
          {account.known.length > 0 && (
            <ol className={styles.items}>
              {account.known.map((item, index) => (
                <li key={index} className={styles.item}>
                  <select
                    className="bb-control"
                    aria-label={c.kindLabel}
                    value={item.kind}
                    onChange={(event) => setItem(index, { kind: event.target.value as ItemKind })}
                    disabled={!!busy}
                  >
                    {ITEM_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kindName[kind]}
                      </option>
                    ))}
                  </select>
                  <input
                    className="bb-control"
                    aria-label={`${c.itemLabel} ${index + 1}`}
                    value={item.text}
                    onChange={(event) => setItem(index, { text: event.target.value })}
                    maxLength={600}
                    placeholder={c.itemPlaceholder}
                    disabled={!!busy}
                  />
                  <button
                    type="button"
                    className={writeStyles.linkButton}
                    onClick={() => patch({ known: account.known.filter((_, i) => i !== index) })}
                  >
                    {c.remove}
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className={styles.row}>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={() => patch({ known: [...account.known, { kind: 'claim', text: '' }] })}
              disabled={!!busy || account.known.length >= 40}
            >
              {c.addItem}
            </button>
          </div>
        </section>

        <section className={styles.block} aria-labelledby="fp-documents-heading">
          <h2 id="fp-documents-heading">{c.documents}</h2>
          <p className={styles.hint}>{c.documentsHint}</p>
          {account.documents.length > 0 && (
            <ul className={styles.docs}>
              {account.documents.map((doc, index) => (
                <li key={index} className={styles.doc}>
                  {doc.image && (
                    // eslint-disable-next-line @next/next/no-img-element -- the redacted upload, as published
                    <img src={doc.image} alt={doc.caption} className={styles.docImage} />
                  )}
                  {!doc.image && (
                    <>
                      <label className={writeStyles.label} htmlFor={`fp-link-${index}`}>
                        {c.linkLabel}
                      </label>
                      <input
                        id={`fp-link-${index}`}
                        className="bb-control"
                        type="url"
                        inputMode="url"
                        value={doc.link ?? ''}
                        onChange={(event) => setDoc(index, { link: event.target.value })}
                        maxLength={2000}
                        placeholder="https://"
                        disabled={!!busy}
                      />
                    </>
                  )}
                  <label className={writeStyles.label} htmlFor={`fp-caption-${index}`}>
                    {c.captionLabel}
                  </label>
                  <input
                    id={`fp-caption-${index}`}
                    className="bb-control"
                    value={doc.caption}
                    onChange={(event) => setDoc(index, { caption: event.target.value })}
                    maxLength={200}
                    placeholder={c.captionPlaceholder}
                    disabled={!!busy}
                  />
                  <button
                    type="button"
                    className={writeStyles.linkButton}
                    onClick={() =>
                      patch({ documents: account.documents.filter((_, i) => i !== index) })
                    }
                  >
                    {c.remove}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {redacting ? (
            <Redactor
              copy={c}
              onCancel={() => setRedacting(false)}
              onAdd={(doc) => {
                setRedacting(false);
                setReplaced(null);
                setAccount((current) => withRedactedDocument(current, doc));
              }}
            />
          ) : (
            <div className={styles.row}>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                onClick={() => (user ? setRedacting(true) : router.push(signInHere()))}
                disabled={!!busy || account.documents.length >= MAX_DOCUMENTS}
              >
                {c.addPhoto}
              </button>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                onClick={() =>
                  patch({
                    documents: [...account.documents, { caption: '', image: null, link: '' }],
                  })
                }
                disabled={!!busy || account.documents.length >= MAX_DOCUMENTS}
              >
                {c.addLink}
              </button>
            </div>
          )}
        </section>

        <section className={styles.block} aria-labelledby="fp-asking-heading">
          <h2 id="fp-asking-heading">{c.asking}</h2>
          <p className={styles.hint}>{c.askingHint}</p>
          <DictationField
            id="fp-asking"
            ariaLabel={c.asking}
            className={styles.text}
            value={account.asking}
            onValueChange={(asking) => patch({ asking })}
            maxLength={6000}
            disabled={!!busy}
            voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
          />
        </section>

        <section className={styles.check} aria-labelledby="fp-check-heading">
          <h2 id="fp-check-heading">{c.checkTitle}</h2>
          <p className={styles.hint}>{c.checkIntro}</p>
          <div className={styles.row}>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={() => void runCheck()}
              disabled={!ready && !account.happened.trim()}
            >
              {check ? c.rerunCheck : c.runCheck}
            </button>
            {asking && (
              <span className={styles.hint} role="status">
                {c.checking}
              </span>
            )}
          </div>
          {user && (
            <label className={styles.confirm}>
              <input
                type="checkbox"
                checked={aiCheck}
                onChange={(event) => toggleAi(event.target.checked)}
              />
              <span>
                {c.aiCheck}
                <span className={styles.hint}> {c.aiCheckHint}</span>
              </span>
            </label>
          )}
          {replaced && (
            <p className={styles.hint} role="status">
              {c.replaced(replaced)}
            </p>
          )}
          {stale && (
            <p className={styles.notice} role="status">
              {c.checkStale}
            </p>
          )}
          {check && (
            <CheckReport
              result={check.result}
              copy={c}
              categoryText={categoryText}
              blockName={blockName}
              onReplace={replaceName}
              disabled={!!busy}
            />
          )}
        </section>

        {needsName && (
          <>
            <label className={writeStyles.label} htmlFor="fp-byline">
              {c.bylineLabel}
            </label>
            <input
              id="fp-byline"
              className={`${writeStyles.byline} bb-control`}
              value={penName}
              onChange={(event) => setPenName(event.target.value)}
              maxLength={80}
              placeholder={c.bylinePlaceholder}
              autoComplete="nickname"
              disabled={!!busy}
            />
          </>
        )}

        {problem && (
          <p role="alert" className={writeStyles.problemLine}>
            {problem}
          </p>
        )}

        {user ? (
          <>
            <label className={styles.confirm}>
              <input
                type="checkbox"
                checked={confirmed}
                disabled={!check || stale || !!busy}
                onChange={(event) => setConfirmedFor(event.target.checked ? snapshot : null)}
              />
              <span>{c.confirm}</span>
            </label>
            <p className={writeStyles.meta} id="fp-publish-state">
              {!ready
                ? needsName && !penName.trim()
                  ? c.needsName
                  : c.needs
                : !check || stale
                  ? c.publishNeedsCheck
                  : !confirmed
                    ? c.publishNeedsConfirm
                    : c.publicNote}
            </p>
            <div className={writeStyles.actions}>
              <button
                type="button"
                className="bb-button bb-button--primary"
                disabled={!canPublish}
                aria-describedby="fp-publish-state"
                onClick={() => void save('published')}
              >
                {busy === 'published' ? c.publishing : c.publish}
              </button>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                disabled={!ready}
                onClick={() => void save('draft')}
              >
                {busy === 'draft' ? c.savingDraft : c.saveDraft}
              </button>
            </div>
            <p className={writeStyles.meta} role="status">
              {savedAt ? c.savedDraft(zurichTime(savedAt)) : c.keptHere}
            </p>
          </>
        ) : (
          <>
            <div className={writeStyles.actions}>
              <button
                type="button"
                className="bb-button bb-button--primary"
                onClick={() => router.push(signInHere())}
              >
                {c.signInToSave}
              </button>
            </div>
            <p className={writeStyles.meta}>{c.keptHere}</p>
          </>
        )}
      </div>
    </div>
  );
}

function CheckReport({
  result,
  copy: c,
  categoryText,
  blockName,
  onReplace,
  disabled,
}: {
  result: CheckResult;
  copy: ReturnType<typeof firstPersonCopy>;
  categoryText: Record<(typeof CHECK_CATEGORIES)[number], readonly [string, string]>;
  blockName: (block: string) => string;
  onReplace: (name: string, gender: Gender) => void;
  disabled: boolean;
}) {
  const count = checkCount(result);
  return (
    <div className={styles.report} aria-live="polite">
      <p>
        <strong>{count ? c.checkFound(count) : c.checkNothing}</strong>
      </p>
      {CHECK_CATEGORIES.filter((category) => result[category].length).map((category) => {
        const [title, note] = categoryText[category];
        return (
          <section key={category} className={styles.category}>
            <h3>{title}</h3>
            <p className={styles.hint}>{note}</p>
            <ul className={styles.findings}>
              {result[category].map((finding) => (
                <li key={finding.term} className={styles.finding}>
                  <p>
                    <strong>{finding.term}</strong>{' '}
                    <span className={styles.hint}>· {c.inBlock(blockName(finding.block))}</span>
                  </p>
                  <blockquote className={styles.excerpt}>{finding.excerpt}</blockquote>
                  {'accused' in finding && finding.accused && (
                    <p className={styles.notice}>{c.accusedNote}</p>
                  )}
                  {category === 'people' && (
                    <div className={styles.row} role="group" aria-label={c.replaceWith}>
                      <span className={styles.hint}>{c.replaceWith}</span>
                      {(
                        [
                          ['man', c.aMan],
                          ['woman', c.aWoman],
                          ['person', c.aPerson],
                        ] as const
                      ).map(([gender, label]) => (
                        <button
                          key={gender}
                          type="button"
                          className="bb-button bb-button--secondary"
                          disabled={disabled}
                          onClick={() => onReplace(finding.term, gender)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className={styles.hint}>
        {result.by === 'rules' ? c.checkByRules : c.checkByModel} {c.checkNotAdvice}
      </p>
    </div>
  );
}
