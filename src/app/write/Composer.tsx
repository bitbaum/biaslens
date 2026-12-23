'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type SetStateAction,
} from 'react';
import { DictationField, Markdown } from '@bitbaum/chatkit/react';

import { useWritingOperation } from '@/app/_components/writing/useWritingOperation';
import { authClient } from '@/lib/auth-client';
import type { WireItem } from '@/lib/wire/parse';
import { DeleteDraft } from '@/app/_components/writing/DeleteDraft';
import { draftState, type ServerCopy } from '@/lib/writing/draft-state';
import { MermaidBlock } from '@bitbaum/bip-kit/react/mermaid';
import { ArticleChartBlock } from '@bitbaum/writingkit/react/chart';
import { previewMarkdown, previewParts } from '@/lib/writing/preview';
import { parseArticleSource } from '@/lib/articlekit';
import { readingMinutes, WRITING_LIMITS, type WritingStatus } from '@/lib/writing/input';
import type { Topic } from '@/lib/writing/trending';
import { zurichTime } from '@/lib/format-time';

import {
  ChartPanel,
  ImprovePanel,
  insertAt,
  PhotoPanel,
  SpeakPanel,
  wrapSelection,
  type Panel,
} from './WritingTools';
import { ImagePanel } from './ImagePanel';
import styles from './write.module.css';
import type { OutputLanguage } from '@/lib/config/languages';
import { writeCopy } from '@/lib/config/write-copy';
import { EndWith, needsLink } from './EndWith';
import type { ArticleAction } from '@/lib/actions/model';
import { firstPersonCopy } from '@/lib/config/first-person-copy';
import { ROUTES } from '@/lib/config/routes';

export interface Source {
  url: string;
  title: string;
  source: string;
}
export interface RespondTo {
  id: string;
  title: string;
  authorName: string;
}
export interface Initial {
  id: string;
  title: string;
  body: string;
  status: WritingStatus;
  source: Source | null;
  respondTo: RespondTo | null;
  /** The author's chosen endings (FEATURE_ARTICLE_ACTIONS). */
  actions?: ArticleAction[];
  /** When the account copy was last saved (ISO). */
  savedAt?: string;
}

const DRAFT_PREFIX = 'biaslens:draft:';
const draftKey = (userId: string | null, editingId: string | null) =>
  DRAFT_PREFIX + (editingId ?? 'new') + ':' + (userId ?? 'anon');

type Fields = { title: string; body: string };

interface Draft {
  title: string;
  body: string;
  source: Source | null;
  respondToId: string | null;
  savedAt: string;
}

/**
 * Drafts this tab wrote (before signing in, or a moment ago) come back by
 * themselves; one left by an earlier session is offered, never filled in
 * silently. sessionStorage is per tab and survives the sign-in round trip.
 */
const TAB_MARK = 'biaslens:draft-tab:';
const markThisTab = (key: string) => {
  try {
    sessionStorage.setItem(TAB_MARK + key, '1');
  } catch {
    /* blocked storage: the draft is offered instead of restored */
  }
};
const writtenThisTab = (key: string) => {
  try {
    return sessionStorage.getItem(TAB_MARK + key) === '1';
  } catch {
    return false;
  }
};

const readDraft = (key: string): Draft | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
};

/** Sign in and come back to this exact page (topic, headline or response kept). */
const signInHere = () =>
  '/sign-in?next=' + encodeURIComponent(window.location.pathname + window.location.search);

/**
 * One place to write: a title, the text, and — if you want one — the
 * headline or article you are answering. Signed in, "Save draft" puts the
 * piece on your account (visible only to you, listed on My desk). Until then
 * the text is kept in this browser, and the page says so; signing in never
 * loses it.
 */
type ComposerProps = {
  /** The language of the page's own words (the article is in whatever language its writer uses). */
  language: OutputLanguage;
  user: { id: string; name: string } | null;
  wire: WireItem[];
  topics: Topic[];
  initialTopic: string | null;
  initialSource: Source | null;
  respondTo: RespondTo | null;
  initial?: Initial;
  /** FEATURE_FIRST_PERSON, decided on the server: offer the guided first-person account. */
  firstPerson?: boolean;
  /** FEATURE_ARTICLE_ACTIONS, decided on the server: offer the "End with" step. */
  articleActions?: boolean;
};

export function Composer(props: ComposerProps) {
  return (
    <ComposerEditor
      key={JSON.stringify([props.user?.id ?? null, props.initial?.id ?? null])}
      {...props}
    />
  );
}

function ComposerEditor({
  language,
  user,
  wire,
  topics,
  initialTopic,
  initialSource,
  respondTo,
  initial,
  firstPerson = false,
  articleActions = false,
}: ComposerProps) {
  const w = writeCopy(language);
  const router = useRouter();
  const editingId = initial?.id && /^[a-zA-Z0-9]{8,16}$/.test(initial.id) ? initial.id : null;
  const key = draftKey(user?.id ?? null, editingId);
  const [title, setTitleState] = useState(initial?.title ?? '');
  const [body, setBodyState] = useState(initial?.body ?? '');
  const [source, setSourceState] = useState<Source | null>(initial?.source ?? initialSource);
  const answering = initial?.respondTo ?? respondTo;
  const [endings, setEndings] = useState<ArticleAction[]>(initial?.actions ?? []);
  const [topic, setTopic] = useState<string | null>(initialTopic);
  const [restored, setRestored] = useState<string | null>(null);
  const [offered, setOffered] = useState<{ key: string; draft: Draft } | null>(null);
  // An account starts nameless; the first piece needs a byline, and the
  // writer chooses it here — a real name or a pen name, theirs to change later.
  const needsName = !!user && !user.name.trim();
  const [penName, setPenName] = useState('');
  const [busy, setBusy] = useState<WritingStatus | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [browserKept, setBrowserKept] = useState(true);
  const [server, setServer] = useState<ServerCopy | null>(
    initial?.savedAt
      ? { at: initial.savedAt, title: initial.title, body: initial.body, status: initial.status }
      : null,
  );
  const [confirmingPublish, setConfirmingPublish] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [droppedImage, setDroppedImage] = useState<File | null>(null);
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [undo, setUndo] = useState<{ before: Fields; after: Fields; context: string } | null>(null);
  const undoRef = useRef<typeof undo>(null);
  const fields = useRef({ title, body });
  const published = useRef(false);
  const writing = useWritingOperation(key, JSON.stringify([title, body, source, answering]));
  const assisting = writing.busy;
  const context = JSON.stringify([source, answering]);
  const canUndo =
    !!undo &&
    undo.context === context &&
    undo.after.title === title &&
    undo.after.body === body &&
    !assisting &&
    !busy;
  const latestDraft = useRef<Draft | null>(null);
  const offering = useRef(false);
  useLayoutEffect(() => {
    offering.current = offered !== null;
  }, [offered]);
  useLayoutEffect(() => {
    latestDraft.current = {
      title,
      body,
      source,
      respondToId: answering?.id ?? null,
      savedAt: new Date().toISOString(),
    };
  }, [title, body, source, answering]);
  useLayoutEffect(
    () => () => {
      const draft = latestDraft.current;
      if (offering.current || published.current || !draft || (!draft.title && !draft.body)) return;
      try {
        localStorage.setItem(key, JSON.stringify({ ...draft, ...fields.current }));
        markThisTab(key);
      } catch {
        /* Device storage can be blocked. */
      }
    },
    [key],
  );

  function edit(patch: Partial<Fields>) {
    published.current = false;
    writing.invalidate();
    undoRef.current = null;
    setUndo(null);
    fields.current = { ...fields.current, ...patch };
    if (patch.title !== undefined) setTitleState(patch.title);
    if (patch.body !== undefined) setBodyState(patch.body);
  }
  const setTitle = (next: SetStateAction<string>) =>
    edit({ title: typeof next === 'function' ? next(fields.current.title) : next });
  const setBody = (next: SetStateAction<string>) =>
    edit({ body: typeof next === 'function' ? next(fields.current.body) : next });
  const setSource = (next: SetStateAction<Source | null>) => {
    published.current = false;
    writing.invalidate();
    undoRef.current = null;
    setUndo(null);
    setSourceState(next);
  };
  function undoChange() {
    const change = undoRef.current;
    if (
      !change ||
      change.context !== context ||
      writing.isBusy() ||
      busy ||
      fields.current.title !== change.after.title ||
      fields.current.body !== change.after.body
    )
      return;
    edit(change.before);
  }
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  function restore(found: Draft) {
    setTitle(found.title);
    setBody(found.body);
    if (found.source) setSource((current) => current ?? found.source);
    setRestored(found.savedAt);
  }

  // A draft this tab wrote comes back — including one typed before signing
  // in, which moves from the anonymous key to this account's. A draft from an
  // earlier session is offered: Resume it, or start empty.
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active || initial) return;
      const anonKey = draftKey(null, editingId);
      let draft = readDraft(key);
      let fresh = writtenThisTab(key);
      if (!draft && user && anonKey !== key) {
        draft = readDraft(anonKey);
        fresh = writtenThisTab(anonKey);
        if (draft) {
          try {
            localStorage.setItem(key, JSON.stringify(draft));
            localStorage.removeItem(anonKey);
            if (fresh) markThisTab(key);
          } catch {
            /* storage full or blocked: the draft is still offered */
          }
        }
      }
      if (!draft || (!draft.title.trim() && !draft.body.trim())) return;
      if (fresh) restore(draft);
      else setOffered({ key, draft });
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per keyed editor, on mount
  }, []);

  // Keep the draft on this device as it is written. While an earlier draft
  // is on offer, nothing is written over it until the writer chooses.
  useEffect(() => {
    if (offered || (!title && !body)) return;
    const handle = window.setTimeout(() => {
      try {
        const draft: Draft = {
          title,
          body,
          source,
          respondToId: answering?.id ?? null,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(key, JSON.stringify(draft));
        markThisTab(key);
        setBrowserKept(true);
      } catch {
        setBrowserKept(false);
      }
    }, 600);
    return () => window.clearTimeout(handle);
  }, [title, body, source, answering, key, offered]);

  const resumeOffered = () => {
    if (!offered) return;
    markThisTab(offered.key);
    restore(offered.draft);
    setOffered(null);
  };
  const discardOffered = () => {
    if (!offered) return;
    try {
      localStorage.removeItem(offered.key);
    } catch {
      /* blocked storage: there is nothing to remove */
    }
    setOffered(null);
  };

  // The text box grows with the article; the page scrolls, never an inner box.
  // Measured again when the box comes back from Preview (it remounts at its
  // minimum height, which hid a long draft and swallowed the scroll) and when
  // the width changes the line breaks.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${Math.max(240, el.scrollHeight)}px`;
    };
    const frame = requestAnimationFrame(fit);
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
    };
  }, [body, tab]);

  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  const ready =
    title.trim().length > 0 &&
    body.trim().length > 0 &&
    !busy &&
    (!needsName || penName.trim().length > 0);
  const needs = needsName ? w.saveNeedsName : w.saveNeeds;
  const headlines = useMemo(() => {
    if (!topic) return wire;
    const found = topics.find((t) => t.label === topic);
    return found ? found.items : wire;
  }, [wire, topics, topic]);

  /** Writing help: a brief becomes a draft; an instruction revises the text. */
  const assist = async (mode: 'draft' | 'improve', instruction: string) => {
    if (!user) {
      router.push(signInHere());
      return;
    }
    if (busy || writing.isBusy()) return;
    setProblems([]);
    const before = { ...fields.current };
    await writing.run(
      async ({ signal }) => {
        const payload = (await fetch('/api/writing/assist', {
          method: 'POST',
          signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ mode, instruction, ...before, language: 'English' }),
        })
          .then((response) => response.json())
          .catch(() => {
            throw new Error(w.helpUnreachable);
          })) as {
          ok?: boolean;
          title?: string;
          body?: string;
          error?: { message?: string };
        };
        if (!payload.ok || !payload.body) throw new Error(payload.error?.message ?? w.helpFailed);
        return { title: payload.title || before.title, body: payload.body };
      },
      (after) => {
        fields.current = after;
        writing.invalidate();
        const change = { before, after, context };
        undoRef.current = change;
        setUndo(change);
        setTitleState(after.title);
        setBodyState(after.body);
        setTab('write');
        setPanel(null);
      },
    );
  };

  const toggle = (next: Panel) => setPanel((current) => (current === next ? null : next));
  /** A picture dropped or pasted on the text opens the image panel with it, to be described. */
  const offerImage = (picture: File) => {
    setDroppedImage(picture);
    setPanel('image');
  };
  const insert = (snippet: string) => {
    setTab('write');
    insertAt(bodyRef, body, snippet, setBody);
    setPanel(null);
  };

  const save = async (status: WritingStatus) => {
    if (!ready) return;
    if (!user) {
      router.push(signInHere());
      return;
    }
    writing.cancel();
    setBusy(status);
    setProblems([]);
    try {
      if (needsName) {
        const { error } = await authClient.updateUser({ name: penName.trim().slice(0, 80) });
        if (!writing.isActive()) return;
        if (error) {
          setProblems([error.message ?? w.bylineFailed]);
          return;
        }
      }
      const response = await fetch(editingId ? `/api/writing/${editingId}` : '/api/writing', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title,
          body,
          status,
          respondToId: answering?.id ?? null,
          sourceUrl: source?.url ?? null,
          sourceTitle: source ? `${source.title} — ${source.source}` : null,
          // Only while the step is offered; unfinished link rows are left out.
          ...(articleActions
            ? { actions: endings.filter((a) => !needsLink(a.type) || a.url?.trim()) }
            : {}),
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        id?: string;
        error?: { message?: string; problems?: string[] };
      };
      if (!writing.isActive()) return;
      if (!payload.ok || !payload.id) {
        setProblems(
          payload.error?.problems?.length
            ? payload.error.problems
            : [payload.error?.message ?? w.saveFailed],
        );
        return;
      }
      published.current = true;
      try {
        localStorage.removeItem(key);
      } catch {
        /* storage blocked: nothing was kept there */
      }
      if (status === 'published') {
        router.push(`/articles/${payload.id}`);
        router.refresh();
      } else if (editingId) {
        // Stay in the editor; the line under it now says the account has it.
        setServer({ at: new Date().toISOString(), title, body, status });
      } else {
        // The draft has an address now: keep writing there, so the next
        // save updates this draft instead of starting another.
        router.replace(`/articles/${payload.id}/edit`);
      }
    } catch {
      setProblems([w.sendFailed]);
    } finally {
      setBusy(null);
    }
  };

  // A piece that is not published yet is a draft: saving it is the default,
  // publishing is a separate, confirmed step. Editing a live article saves it.
  const isLive = editingId !== null && initial?.status === 'published';
  const primaryStatus: WritingStatus = isLive ? 'published' : 'draft';
  const askPublish = () => {
    if (!ready) return;
    if (!user) {
      router.push(signInHere());
      return;
    }
    setConfirmingPublish(true);
  };

  const onKey = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void save(primaryStatus);
    }
  };

  const saveLine = draftState({
    signedIn: !!user,
    title,
    body,
    server,
    browserKept,
    time: zurichTime,
  });
  const draftLabel = busy === 'draft' ? w.savingDraft : isLive ? w.unpublish : w.saveDraft;

  const publishLabel = !user
    ? w.signInToPublish
    : busy === 'published'
      ? w.publishing
      : isLive
        ? w.saveChanges
        : w.publish;

  return (
    <div className={styles.page} onKeyDown={onKey}>
      <header className={styles.head}>
        <p className={styles.kicker}>{editingId ? w.edit : w.write}</p>
        <h1>
          {editingId
            ? isLive
              ? w.editArticle
              : w.editDraft
            : answering
              ? w.writeResponse
              : w.write}
        </h1>
        {!editingId && <p className={styles.dek}>{answering ? w.responseDek : w.dek}</p>}
        {firstPerson && !editingId && !answering && (
          <p className={styles.meta}>
            {firstPersonCopy(language).entryLead}{' '}
            <Link href={ROUTES.whatHappened}>{firstPersonCopy(language).entryAction}</Link>
          </p>
        )}
      </header>

      {answering && (
        <p className={styles.context}>
          {w.inResponseTo} <Link href={`/articles/${answering.id}`}>{answering.title}</Link> {w.by}{' '}
          {answering.authorName}.
        </p>
      )}

      {source ? (
        <div className={styles.context}>
          <span>
            {w.about}{' '}
            <a href={source.url} rel="noreferrer">
              {source.title}
            </a>{' '}
            <span className={styles.meta}>· {source.source}</span>
          </span>
          <button type="button" className={styles.linkButton} onClick={() => setSource(null)}>
            {w.remove}
          </button>
        </div>
      ) : (
        !editingId &&
        !answering &&
        wire.length > 0 && (
          <details className={styles.topics}>
            <summary id="topics-heading">{w.topicsTitle}</summary>
            {topics.length > 0 && (
              <div className={styles.chips} role="group" aria-label={w.topicsLabel}>
                <span className={styles.meta}>{w.wiresNow}</span>
                {topics.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    className={styles.chip}
                    aria-pressed={topic === t.label}
                    onClick={() => setTopic(topic === t.label ? null : t.label)}
                  >
                    {t.label} <span className={styles.meta}>· {w.chipSources(t.sources)}</span>
                  </button>
                ))}
              </div>
            )}
            <ul className={styles.headlines}>
              {headlines.slice(0, topic ? 12 : 6).map((item) => (
                <li key={item.link}>
                  <span>
                    {item.title}{' '}
                    <span className={styles.meta}>
                      · {item.source}
                      {item.published ? ` · ${zurichTime(item.published)}` : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={styles.linkButton}
                    onClick={() => {
                      setSource({ url: item.link, title: item.title, source: item.source });
                      bodyRef.current?.focus();
                    }}
                  >
                    {w.writeAbout}
                  </button>
                </li>
              ))}
            </ul>
            <p className={styles.meta}>{w.topicsNote}</p>
          </details>
        )
      )}

      {offered && (
        <section className={styles.panel} aria-labelledby="offered-heading">
          <div className={styles.panelHead}>
            <h2 id="offered-heading">{w.offeredTitle}</h2>
            <p className={styles.meta}>
              “{offered.draft.title.trim() || offered.draft.body.trim().slice(0, 80) + '…'}”, last
              changed {zurichTime(offered.draft.savedAt)}. It is not on your account.
            </p>
          </div>
          <div className={styles.panelActions}>
            <button type="button" className="bb-button bb-button--primary" onClick={resumeOffered}>
              {title.trim() || body.trim() ? w.resumeReplace : w.resume}
            </button>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={discardOffered}
            >
              {w.startEmpty}
            </button>
          </div>
          <p className={styles.meta}>{w.startEmptyNote}</p>
        </section>
      )}

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (primaryStatus === 'published' || !user) void save('published');
          else void save('draft');
        }}
      >
        <label className={styles.label} htmlFor="write-title">
          {w.title}
        </label>
        <DictationField
          id="write-title"
          ariaLabel={w.title}
          className={styles.title}
          multiline={false}
          value={title}
          onValueChange={setTitle}
          maxLength={WRITING_LIMITS.title}
          placeholder={w.titlePlaceholder}
          inputProps={{ autoComplete: 'off' }}
          disabled={!!busy}
          voice={{ transcribeUrl: '/api/transcribe', rememberKey: 'biaslens:dictation' }}
        />
        <div className={styles.editorHead}>
          <div className={styles.tabs} role="tablist" aria-label={w.tabsLabel}>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'write'}
              className={styles.tab}
              onClick={() => setTab('write')}
            >
              {w.write}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'preview'}
              className={styles.tab}
              onClick={() => setTab('preview')}
            >
              {w.preview}
            </button>
          </div>
          <div className={styles.toolbar} role="toolbar" aria-label={w.toolsLabel}>
            <button
              type="button"
              className={styles.tool}
              aria-pressed={panel === 'speak'}
              onClick={() => toggle('speak')}
              title={w.speakTitle}
            >
              {w.speak}
            </button>
            <button
              type="button"
              className={styles.tool}
              aria-pressed={panel === 'improve'}
              onClick={() => toggle('improve')}
              disabled={!body.trim()}
              title={body.trim() ? w.improveTitle : w.improveTitleEmpty}
            >
              {w.improve}
            </button>
            <button
              type="button"
              className={styles.tool}
              aria-pressed={panel === 'photo'}
              onClick={() => toggle('photo')}
              title={w.photoTitle}
            >
              {w.photo}
            </button>
            <button
              type="button"
              className={styles.tool}
              aria-pressed={panel === 'image'}
              onClick={() => toggle('image')}
              title={w.imageTitle}
            >
              {w.image}
            </button>
            <button
              type="button"
              className={styles.tool}
              aria-pressed={panel === 'chart'}
              onClick={() => toggle('chart')}
              title={w.chartTitle}
            >
              {w.chart}
            </button>
            <span className={styles.toolGap} aria-hidden="true" />
            <button
              type="button"
              className={styles.tool}
              onClick={() => wrapSelection(bodyRef, body, '## ', '', w.heading, setBody)}
              aria-label={w.heading}
              title={w.headingTitle}
            >
              H
            </button>
            <button
              type="button"
              className={styles.tool}
              onClick={() => wrapSelection(bodyRef, body, '**', '**', w.inBold, setBody)}
              aria-label={w.bold}
              title={w.boldTitle}
            >
              B
            </button>
            <button
              type="button"
              className={styles.tool}
              onClick={() => wrapSelection(bodyRef, body, '> ', '', w.inQuote, setBody)}
              aria-label={w.quote}
              title={w.quoteTitle}
            >
              “
            </button>
            <button
              type="button"
              className={styles.tool}
              onClick={() => wrapSelection(bodyRef, body, '- ', '', w.inPoint, setBody)}
              aria-label={w.list}
              title={w.listTitle}
            >
              •
            </button>
            <button
              type="button"
              className={styles.tool}
              onClick={() => wrapSelection(bodyRef, body, '[', '](https://)', w.inLink, setBody)}
              aria-label={w.link}
              title={w.linkTitle}
            >
              {w.link}
            </button>
          </div>
        </div>

        {panel === 'speak' && (
          <SpeakPanel
            copy={w}
            onEdit={writing.invalidate}
            busy={assisting}
            canDraft={!!user}
            onBrief={(brief) => void assist('draft', brief)}
            onDictate={(text) => insert(text)}
          />
        )}
        {panel === 'improve' && (
          <ImprovePanel
            copy={w}
            onEdit={writing.invalidate}
            busy={assisting}
            canUndo={canUndo}
            onUndo={undoChange}
            onImprove={(instruction) => void assist('improve', instruction)}
          />
        )}
        {panel === 'photo' && <PhotoPanel copy={w} onPick={insert} />}
        {panel === 'image' && (
          <ImagePanel
            key={droppedImage ? droppedImage.name + droppedImage.size : 'pick'}
            copy={w}
            initialFile={droppedImage}
            onInsert={(markdown) => {
              setDroppedImage(null);
              insert(markdown);
            }}
          />
        )}
        {panel === 'chart' && <ChartPanel copy={w} onInsert={insert} />}

        {writing.busy && (
          <button type="button" className="bb-button bb-button--secondary" onClick={writing.cancel}>
            {w.cancelHelp}
          </button>
        )}
        {writing.error && (
          <p role="alert" className={styles.problemLine}>
            {writing.error}
          </p>
        )}
        {tab === 'write' ? (
          <textarea
            id="write-body"
            ref={bodyRef}
            aria-label={w.articleLabel}
            className={`${styles.body} bb-control`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            onPaste={(event) => {
              const picture = [...event.clipboardData.files].find((f) =>
                f.type.startsWith('image/'),
              );
              if (picture) {
                event.preventDefault();
                offerImage(picture);
                return;
              }
              const pasted = event.clipboardData.getData('text/plain');
              if (!pasted.trimStart().startsWith('---')) return;
              const parsed = parseArticleSource(pasted);
              if (!parsed.ok) return;
              event.preventDefault();
              if (!title.trim()) setTitle(parsed.article.frontmatter.title);
              setBody(parsed.article.body);
            }}
            onDragOver={(event) => {
              if ([...event.dataTransfer.items].some((item) => item.type.startsWith('image/')))
                event.preventDefault();
            }}
            onDrop={(event) => {
              const picture = [...event.dataTransfer.files].find((f) =>
                f.type.startsWith('image/'),
              );
              if (!picture) return;
              event.preventDefault();
              offerImage(picture);
            }}
            maxLength={WRITING_LIMITS.body}
            placeholder={w.bodyPlaceholder}
            disabled={!!busy}
          />
        ) : (
          <div className={`${styles.preview} journalTheme`} aria-label={w.preview}>
            {body.trim() ? (
              previewParts(body).map((part, i) =>
                part.kind === 'chart' ? (
                  <ArticleChartBlock key={i} source={part.source} showProblem />
                ) : part.kind === 'mermaid' ? (
                  <MermaidBlock key={i} code={part.code} />
                ) : (
                  <Markdown key={i} text={previewMarkdown(part.text)} />
                ),
              )
            ) : (
              <p className={styles.meta}>{w.nothingToPreview}</p>
            )}
          </div>
        )}
        {canUndo && (
          <p className={styles.meta}>
            {w.changed}{' '}
            <button type="button" className={styles.linkButton} onClick={undoChange}>
              {w.undo}
            </button>
          </p>
        )}
        {needsName && (
          <>
            <label className={styles.label} htmlFor="write-byline">
              {w.byline}
            </label>
            <input
              id="write-byline"
              className={`${styles.byline} bb-control`}
              value={penName}
              onChange={(event) => setPenName(event.target.value)}
              maxLength={80}
              placeholder={w.bylinePlaceholder}
              autoComplete="nickname"
              disabled={!!busy}
            />
            <p className={styles.meta}>{w.bylineNote}</p>
          </>
        )}
        <p className={styles.meta} aria-live="polite">
          {words} {words === 1 ? w.word : w.words} · {w.minutes(readingMinutes(body))}
          {restored ? ` · ${w.restored(zurichTime(restored))}` : ''}
        </p>
        {saveLine && (
          <p className={styles.meta} role="status">
            {saveLine}
          </p>
        )}

        {problems.length > 0 && (
          <div role="alert" className={styles.problems}>
            <ul>
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {confirmingPublish && user && (
          <div className={styles.panel} role="alertdialog" aria-labelledby="publish-confirm">
            <p id="publish-confirm">
              {w.confirmPublish(title.trim(), user.name.trim() || penName.trim() || w.you)}
            </p>
            <div className={styles.panelActions}>
              <button
                type="button"
                className="bb-button bb-button--primary"
                disabled={!!busy}
                onClick={() => {
                  setConfirmingPublish(false);
                  void save('published');
                }}
              >
                {w.yesPublish}
              </button>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                onClick={() => setConfirmingPublish(false)}
              >
                {w.notYet}
              </button>
            </div>
          </div>
        )}

        {user && !ready && !busy && (
          // Said on the page, not only in a tooltip a phone never shows.
          <p className={styles.meta} id="write-needs">
            {needs}
          </p>
        )}
        {articleActions && user && (
          <EndWith language={language} value={endings} onChange={setEndings} disabled={!!busy} />
        )}
        <div className={styles.actions}>
          {user && !isLive ? (
            <>
              <button
                type="submit"
                className={`${styles.primary} bb-button bb-button--primary`}
                disabled={!ready}
                title={ready ? w.saveNote : needs}
              >
                {draftLabel}
              </button>
              <button
                type="button"
                className="bb-button bb-button--secondary"
                disabled={!ready}
                onClick={askPublish}
              >
                {publishLabel}
              </button>
            </>
          ) : (
            <>
              <button
                type="submit"
                className={`${styles.primary} bb-button bb-button--primary`}
                disabled={!ready}
              >
                {publishLabel}
              </button>
              {user ? (
                <button
                  type="button"
                  className="bb-button bb-button--secondary"
                  disabled={!ready}
                  title={w.unpublishTitle}
                  onClick={() => void save('draft')}
                >
                  {draftLabel}
                </button>
              ) : (
                <button
                  type="button"
                  className="bb-button bb-button--secondary"
                  title={w.signInSaveTitle}
                  onClick={() => router.push(signInHere())}
                >
                  {w.signInToSave}
                </button>
              )}
            </>
          )}
          {editingId && (
            <Link className="bb-button bb-button--secondary" href={`/articles/${editingId}`}>
              {w.cancel}
            </Link>
          )}
          {editingId && !isLive && (
            <DeleteDraft
              id={editingId}
              onDeleted={() => {
                published.current = true;
                try {
                  localStorage.removeItem(key);
                } catch {
                  /* storage blocked: nothing was kept there */
                }
                router.push('/desk');
                router.refresh();
              }}
            />
          )}
        </div>
        <p className={styles.meta}>
          {!user
            ? w.signedOutNote
            : isLive
              ? w.publishedNote(user.name.trim() || penName.trim() || w.you)
              : w.draftNote}
        </p>
      </form>
    </div>
  );
}
