/**
 * FEATURE_FIRST_PERSON gates everything B2 adds: off, the page and the API
 * answer 404, Write shows no entry point and a saved draft opens in the
 * ordinary editor; on, they work.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { accountLabels } from '@/lib/config/first-person-copy';
import { composeAccount } from '@/lib/first-person/account';

const ID = 'a1b2c3d4e5f6';
const ACCOUNT_BODY = composeAccount(
  {
    title: 'A night at the station',
    happened: 'The fictional Marco Keller pushed me at Bar Lindenhof.',
    known: [{ kind: 'hearsay', text: 'A waiter said he had been there before.' }],
    documents: [],
    asking: 'An answer from the police.',
  },
  accountLabels('en'),
);

const mocks = vi.hoisted(() => ({
  article: null as null | Record<string, unknown>,
}));

vi.mock('@/lib/auth', () => ({
  getSession: async () => ({ user: { id: 'writer-1', name: 'A Writer' } }),
  requireUser: async () => ({ user: { id: 'writer-1' }, response: null }),
}));
vi.mock('@/lib/i18n/ui-locale', () => ({ uiLocale: async () => 'en' }));
vi.mock('@/lib/writing/load', () => ({ loadWrittenArticle: async () => mocks.article }));
vi.mock('@/lib/reports/store', () => ({ PUBLIC_ID: /^[a-z0-9]{12}$/ }));
vi.mock('@/lib/wire/load', () => ({ loadWire: async () => ({ items: [] }) }));
vi.mock('@/lib/writing/trending', () => ({ trendingTopics: () => [] }));
vi.mock('./FirstPersonComposer', () => ({ FirstPersonComposer: () => null }));
vi.mock('@/app/write/Composer', () => ({ Composer: () => null }));
vi.mock('@bitbaum/ai-kit', () => ({
  sharedTurnMemory: () => ({
    cooldown: {
      record: () => undefined,
      filter: (c: unknown[]) => c,
      cooling: () => [],
    },
  }),
  ChainExhaustedError: class extends Error {},
  TurnUnanswered: class extends Error {},
  ask: async () => ({
    text: JSON.stringify({ people: [{ name: 'Marco Keller', accused: true }], venues: [] }),
  }),
  freeChain: () => [{ name: 'test' }],
  usableChain: () => [{ name: 'test' }],
}));

const digest = (error: unknown) => (error as { digest?: string }).digest ?? '';
async function thrown(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    return digest(error);
  }
  return 'rendered';
}

const draft = () => ({
  id: ID,
  authorId: 'writer-1',
  title: 'A night at the station',
  body: ACCOUNT_BODY,
  status: 'draft',
  updatedAt: new Date('2026-12-01T10:00:00Z'),
  respondToId: null,
  sourceTitle: null,
  sourceUrl: null,
});

function checkRequest(ai: boolean | 'absent' = true) {
  return new Request('https://example.test/api/writing/what-happened/check', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...(ai === 'absent' ? {} : { ai }), text: 'Marco Keller pushed me.' }),
  });
}

beforeEach(() => {
  mocks.article = null;
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('with FEATURE_FIRST_PERSON off (the default)', () => {
  beforeEach(() => vi.stubEnv('FEATURE_FIRST_PERSON', ''));

  it('the page is not found', async () => {
    const { default: Page } = await import('./page');
    expect(await thrown(() => Page({ searchParams: Promise.resolve({}) }))).toMatch(/404/);
  });

  it('the check API is not found', async () => {
    const { POST } = await import('@/app/api/writing/what-happened/check/route');
    const response = await POST(checkRequest());
    expect(response.status).toBe(404);
  });

  it('Write is told not to show the entry point', async () => {
    const { default: WritePage } = await import('@/app/write/page');
    const page = (await WritePage({ searchParams: Promise.resolve({}) })) as {
      props: { children: { props: { firstPerson: boolean } } };
    };
    expect(page.props.children.props.firstPerson).toBe(false);
  });

  it('a draft written as an account opens in the ordinary editor', async () => {
    mocks.article = draft();
    const { default: Edit } = await import('@/app/articles/[id]/edit/page');
    expect(await thrown(() => Edit({ params: Promise.resolve({ id: ID }) }))).toBe('rendered');
  });
});

describe('with FEATURE_FIRST_PERSON=1', () => {
  beforeEach(() => vi.stubEnv('FEATURE_FIRST_PERSON', '1'));

  it('the page renders', async () => {
    const { default: Page } = await import('./page');
    expect(await thrown(() => Page({ searchParams: Promise.resolve({}) }))).toBe('rendered');
  });

  it('the check API answers with the model’s names', async () => {
    const { POST } = await import('@/app/api/writing/what-happened/check/route');
    const response = await POST(checkRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      people: [{ name: 'Marco Keller', accused: true }],
    });
  });

  it('the check API sends nothing to a model unless the writer asked for it', async () => {
    const { POST } = await import('@/app/api/writing/what-happened/check/route');
    expect((await POST(checkRequest('absent'))).status).toBe(400);
    expect((await POST(checkRequest(false))).status).toBe(400);
  });

  it('Write offers the entry point', async () => {
    const { default: WritePage } = await import('@/app/write/page');
    const page = (await WritePage({ searchParams: Promise.resolve({}) })) as {
      props: { children: { props: { firstPerson: boolean } } };
    };
    expect(page.props.children.props.firstPerson).toBe(true);
  });

  it('a draft written as an account reopens in the guided form, and the guided form opens it', async () => {
    mocks.article = draft();
    const { default: Edit } = await import('@/app/articles/[id]/edit/page');
    expect(await thrown(() => Edit({ params: Promise.resolve({ id: ID }) }))).toMatch(
      /NEXT_REDIRECT.*\/write\/what-happened\?draft=a1b2c3d4e5f6/,
    );
    const { default: Page } = await import('./page');
    expect(await thrown(() => Page({ searchParams: Promise.resolve({ draft: ID }) }))).toBe(
      'rendered',
    );
  });

  it('an ordinary draft stays in the ordinary editor', async () => {
    mocks.article = { ...draft(), body: 'Just an article.\n\n## What happened\n\nMore.' };
    const { default: Edit } = await import('@/app/articles/[id]/edit/page');
    expect(await thrown(() => Edit({ params: Promise.resolve({ id: ID }) }))).toBe('rendered');
    const { default: Page } = await import('./page');
    expect(await thrown(() => Page({ searchParams: Promise.resolve({ draft: ID }) }))).toMatch(
      /NEXT_REDIRECT.*\/articles\/a1b2c3d4e5f6\/edit/,
    );
  });
});
