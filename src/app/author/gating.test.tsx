/**
 * FEATURE_AUTHOR_PROFILE gates everything author profiles add: off, every
 * page and API answers 404 and every byline reads exactly as before; on, the
 * page, the alias, the editor's API and the linked bylines work. Fictional
 * accounts throughout.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthorProfile } from '@/lib/authors/profile';

const PROFILE: AuthorProfile = {
  accountId: 'writer-1',
  handle: 'lena',
  displayName: 'Lena M.',
  bio: 'Notes from my street in Zurich.',
  portrait: null,
  links: [{ label: 'Newsletter', url: 'https://example.org/lena' }],
  createdAt: new Date('2026-11-01T10:00:00Z'),
  updatedAt: new Date('2026-11-01T10:00:00Z'),
};

const mocks = vi.hoisted(() => ({
  session: null as null | {
    user: { id: string; name: string; email: string; emailVerified: boolean };
  },
  saved: [] as unknown[],
  bylinesFor: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  getSession: async () => mocks.session,
  sessionFor: async () => mocks.session,
}));
vi.mock('@/lib/i18n/ui-locale', () => ({ uiLocale: async () => 'en' }));
vi.mock('@/lib/db/client', () => ({ db: {} }));
vi.mock('@/app/_components/author/AuthorProfileEditor', () => ({
  AuthorProfileEditor: () => null,
}));
vi.mock('@/lib/authors/store', () => ({
  getAuthorByHandle: async (_db: unknown, handle: string) =>
    handle === 'lena' || handle === 'cato' ? { ...PROFILE, handle } : null,
  getAuthorByAccount: async (_db: unknown, id: string) => (id === 'writer-1' ? PROFILE : null),
  listAuthorArticles: async () => [
    {
      id: 'a1b2c3d4e5f6',
      title: 'The tram stop nobody fixed',
      excerpt: 'For a year the shelter has leaked.',
      publishedAt: new Date('2026-12-01T09:00:00Z'),
      readingMinutes: 4,
      respondToId: null,
      sourceTitle: null,
      image: { url: '/media/uploads/stop.webp', alt: 'The shelter' },
    },
  ],
  authorRecord: async () => ({ pieces: 1, since: new Date('2026-12-01T09:00:00Z') }),
  saveAuthorProfile: async (_db: unknown, accountId: string, input: object) => {
    mocks.saved.push(input);
    return { ok: true, profile: { ...PROFILE, ...input, accountId } };
  },
  bylinesFor: mocks.bylinesFor,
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

const props = (handle: string, query: Record<string, string> = {}) => ({
  params: Promise.resolve({ handle }),
  searchParams: Promise.resolve(query),
});

const html = async (handle: string, query: Record<string, string> = {}) => {
  const { default: Page } = await import('./[handle]/page');
  return renderToStaticMarkup((await Page(props(handle, query))) as ReactElement);
};

const post = (body: unknown) =>
  new Request('https://example.test/api/author', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const writer = {
  id: 'writer-1',
  name: 'Account Name',
  email: 'w@example.org',
  emailVerified: true,
};

beforeEach(() => {
  vi.stubEnv('DATABASE_URL', 'postgres://test');
  mocks.session = null;
  mocks.saved = [];
  mocks.bylinesFor.mockReset();
  mocks.bylinesFor.mockResolvedValue(
    new Map([['writer-1', { handle: 'lena', displayName: 'Lena M.' }]]),
  );
});
afterEach(() => vi.unstubAllEnvs());

describe('with FEATURE_AUTHOR_PROFILE off (the default)', () => {
  beforeEach(() => vi.stubEnv('FEATURE_AUTHOR_PROFILE', ''));

  it('an author page is not found, and asks not to be indexed', async () => {
    const { default: Page, generateMetadata } = await import('./[handle]/page');
    expect(await thrown(() => Page(props('lena')))).toMatch(/404/);
    expect((await generateMetadata(props('lena'))).robots).toMatchObject({ index: false });
  });

  it('/cato is not found', async () => {
    const { default: Alias } = await import('@/app/cato/page');
    expect(await thrown(() => Alias())).toMatch(/404/);
  });

  it('the editor’s API is not found', async () => {
    mocks.session = { user: writer };
    const { GET, POST } = await import('@/app/api/author/route');
    expect((await GET(new Request('https://example.test/api/author'))).status).toBe(404);
    expect((await POST(post({ handle: 'lena', displayName: 'Lena' }))).status).toBe(404);
    expect(mocks.saved).toEqual([]);
  });

  it('bylines are unchanged: no profile is looked up and no link is drawn', async () => {
    const { authorBylines } = await import('@/lib/authors/load');
    const bylines = await authorBylines(['writer-1']);
    expect(bylines.size).toBe(0);
    expect(mocks.bylinesFor).not.toHaveBeenCalled();
    const { AuthorName } = await import('@/app/_components/author/AuthorName');
    expect(
      renderToStaticMarkup(
        <AuthorName authorId="writer-1" name="Account Name" bylines={bylines} />,
      ),
    ).toBe('Account Name');
  });
});

describe('with FEATURE_AUTHOR_PROFILE=1', () => {
  beforeEach(() => vi.stubEnv('FEATURE_AUTHOR_PROFILE', '1'));

  it('a visitor sees the masthead and the pieces, and no Write button', async () => {
    const page = await html('lena');
    expect(page).toContain('<h1');
    expect(page).toContain('Lena M.');
    expect(page).toContain('Notes from my street in Zurich.');
    expect(page).toContain('1 published piece');
    expect(page).toContain('Writing here since 1 December 2026');
    expect(page).toContain('href="/articles/a1b2c3d4e5f6"');
    expect(page).toContain('4 min read');
    expect(page).toContain('src="/media/uploads/stop.webp"');
    expect(page).toContain('href="https://example.org/lena"');
    expect(page).not.toContain('bb-button--primary');
    expect(page).not.toContain('Edit profile');
    // Only what the writer chose to show: never the account's own name or address.
    expect(page).not.toContain('Account Name');
    expect(page).not.toContain('@example.org');
  });

  it('the writer sees one primary action, Write, and the first-person mode when it is on', async () => {
    mocks.session = { user: writer };
    let page = await html('lena');
    expect(page.match(/bb-button--primary/g)).toHaveLength(1);
    expect(page).toMatch(/href="\/write"[^>]*>Write</);
    expect(page).toContain('Edit profile');
    expect(page).not.toContain('/write/what-happened');
    vi.stubEnv('FEATURE_FIRST_PERSON', '1');
    page = await html('lena');
    expect(page).toContain('href="/write/what-happened"');
    expect(page.match(/bb-button--primary/g)).toHaveLength(1);
  });

  it('takes its title and description from the profile', async () => {
    const { generateMetadata } = await import('./[handle]/page');
    const meta = await generateMetadata(props('lena'));
    expect(meta.title).toBe('Lena M.');
    expect(meta.description).toBe('Notes from my street in Zurich.');
  });

  it('an unknown or impossible handle is not found', async () => {
    const { default: Page } = await import('./[handle]/page');
    expect(await thrown(() => Page(props('nobody')))).toMatch(/404/);
    expect(await thrown(() => Page(props('..%2Fsettings')))).toMatch(/404/);
    expect(await thrown(() => Page(props('%E0%A4%A')))).toMatch(/404/);
  });

  it('/cato leads to the owner’s page', async () => {
    const { default: Alias } = await import('@/app/cato/page');
    expect(await thrown(() => Alias())).toMatch(/NEXT_REDIRECT.*\/author\/cato/);
  });

  it('the API saves the signed-in writer’s own profile', async () => {
    const { GET, POST } = await import('@/app/api/author/route');
    expect((await GET(new Request('https://example.test/api/author'))).status).toBe(401);
    mocks.session = { user: writer };
    const read = await GET(new Request('https://example.test/api/author'));
    expect(await read.json()).toMatchObject({
      ok: true,
      profile: { handle: 'lena' },
      owner: false,
    });
    const response = await POST(post({ handle: '@Lena', displayName: 'Lena M.', links: [] }));
    expect(response.status).toBe(200);
    expect(mocks.saved).toEqual([
      { handle: 'lena', displayName: 'Lena M.', bio: '', portrait: null, links: [] },
    ]);
  });

  it('the API refuses a bad profile field by field, and the owner’s handle to anyone else', async () => {
    mocks.session = { user: writer };
    const { POST } = await import('@/app/api/author/route');
    const bad = await POST(post({ handle: 'x', displayName: '' }));
    expect(bad.status).toBe(422);
    expect(await bad.json()).toMatchObject({
      error: {
        problems: [
          { field: 'handle', problem: 'short' },
          { field: 'displayName', problem: 'missing' },
        ],
      },
    });
    const cato = await POST(post({ handle: 'cato', displayName: 'Cato' }));
    expect(cato.status).toBe(422);
    mocks.session = { user: { ...writer, id: 'owner', email: 'cato@orangecat.ch' } };
    expect((await POST(post({ handle: 'cato', displayName: 'Cato' }))).status).toBe(200);
    // An unverified address is not the owner's.
    mocks.session = {
      user: { ...writer, id: 'owner', email: 'cato@orangecat.ch', emailVerified: false },
    };
    expect((await POST(post({ handle: 'cato', displayName: 'Cato' }))).status).toBe(422);
  });

  it('bylines link to the author’s page, under the name they chose', async () => {
    const { authorBylines } = await import('@/lib/authors/load');
    const bylines = await authorBylines(['writer-1', 'reader-2']);
    const { AuthorName } = await import('@/app/_components/author/AuthorName');
    const linked = renderToStaticMarkup(
      <AuthorName authorId="writer-1" name="Account Name" bylines={bylines} />,
    );
    expect(linked).toMatch(/<a [^>]*href="\/author\/lena"[^>]*>Lena M\.<\/a>/);
    expect(linked).toContain('rel="author"');
    expect(
      renderToStaticMarkup(<AuthorName authorId="reader-2" name="A reader" bylines={bylines} />),
    ).toBe('A reader');
  });
});
