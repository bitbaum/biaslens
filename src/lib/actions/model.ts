/**
 * "What can I do now": the typed actions an article ends with
 * (FEATURE_ARTICLE_ACTIONS). The author picks them; nothing is suggested by a
 * model and nothing is sent anywhere. At most four, the first is the primary
 * button and the rest are quiet links. `resolveActions` decides what shows.
 */

/** Types an author sets by hand, each with a link the reader opens. */
export const LINK_ACTIONS = ['read', 'watch_listen', 'go', 'learn'] as const;
/** Types the page builds itself, with no data of their own. */
export const DERIVED_ACTIONS = ['discuss', 'follow'] as const;
export const ACTION_TYPES = [...LINK_ACTIONS, ...DERIVED_ACTIONS] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export const MAX_ACTIONS = 4;
export const ACTION_LIMITS = { title: 80, url: 2000 } as const;

export interface ArticleAction {
  type: ActionType;
  /** What the link says; optional, the type's own label is used without it. */
  title?: string;
  /** https link (link types only). */
  url?: string;
  /** `go` only: YYYY-MM-DD; the action is hidden after this day. */
  date?: string;
}

export type ParsedActions = { ok: true; actions: ArticleAction[] } | { ok: false; problem: string };

const isType = (value: unknown): value is ActionType =>
  typeof value === 'string' && (ACTION_TYPES as readonly string[]).includes(value);

const isLink = (type: ActionType) => (LINK_ACTIONS as readonly string[]).includes(type);

export function httpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z'));

/** Untrusted input to a clean list, or what is wrong with it. Empty is fine. */
export function parseActions(input: unknown): ParsedActions {
  if (input === undefined || input === null) return { ok: true, actions: [] };
  if (!Array.isArray(input)) return { ok: false, problem: 'Actions must be a list.' };
  if (input.length > MAX_ACTIONS)
    return { ok: false, problem: `Choose at most ${MAX_ACTIONS} actions.` };
  const actions: ArticleAction[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object' || !isType((raw as { type?: unknown }).type))
      return { ok: false, problem: 'An action has an unknown type.' };
    const r = raw as Record<string, unknown>;
    const type = r.type as ActionType;
    const action: ArticleAction = { type };
    if (r.title !== undefined && r.title !== null && r.title !== '') {
      if (typeof r.title !== 'string' || r.title.length > ACTION_LIMITS.title)
        return {
          ok: false,
          problem: `A label must be ${ACTION_LIMITS.title} characters or fewer.`,
        };
      action.title = r.title.trim();
    }
    if (isLink(type)) {
      const url = typeof r.url === 'string' ? r.url.trim() : '';
      if (!url || url.length > ACTION_LIMITS.url || !httpsUrl(url))
        return { ok: false, problem: 'Each link action needs an https link.' };
      action.url = url;
    }
    if (type === 'go' && r.date !== undefined && r.date !== null && r.date !== '') {
      if (typeof r.date !== 'string' || !isDay(r.date))
        return { ok: false, problem: 'A date looks like 2026-12-31.' };
      action.date = r.date;
    }
    actions.push(action);
  }
  return { ok: true, actions };
}

/** What the page knows when it builds the ending. */
export interface ActionContext {
  articleId: string;
  /** The headline the piece is about; the default "read" action. */
  sourceUrl: string | null;
  sourceTitle: string | null;
  published: boolean;
  /** `/author/<handle>` when the writer has a profile page, else null. */
  authorPath: string | null;
  /** Today as YYYY-MM-DD in the site's time zone. */
  today: string;
}

export interface ResolvedAction {
  type: ActionType;
  title?: string;
  href: string;
  /** Opens another site. */
  external: boolean;
  date?: string;
}

/**
 * The actions to show, in order; the first is the primary. Past `go` actions
 * and ones that cannot be built drop out. With nothing chosen by the author
 * the defaults are read (the headline's source) + discuss + follow.
 */
export function resolveActions(
  stored: ArticleAction[] | null | undefined,
  ctx: ActionContext,
): ResolvedAction[] {
  if (!ctx.published) return [];
  const chosen: ArticleAction[] = stored?.length
    ? stored
    : [
        ...(ctx.sourceUrl && httpsUrl(ctx.sourceUrl)
          ? [{ type: 'read' as const, url: ctx.sourceUrl, title: ctx.sourceTitle ?? undefined }]
          : []),
        { type: 'discuss' },
        { type: 'follow' },
      ];
  const out: ResolvedAction[] = [];
  for (const a of chosen.slice(0, MAX_ACTIONS)) {
    if (a.type === 'go' && a.date && a.date < ctx.today) continue;
    if (a.type === 'discuss')
      out.push({
        type: a.type,
        title: a.title,
        href: `/write?respondTo=${ctx.articleId}`,
        external: false,
      });
    else if (a.type === 'follow') {
      if (ctx.authorPath)
        out.push({ type: a.type, title: a.title, href: ctx.authorPath, external: false });
    } else if (a.url && httpsUrl(a.url))
      out.push({ type: a.type, title: a.title, href: a.url, external: true, date: a.date });
  }
  return out;
}
