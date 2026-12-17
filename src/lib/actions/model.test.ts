import { describe, expect, it } from 'vitest';

import { parseActions, resolveActions, type ActionContext } from './model';

const ctx = (over: Partial<ActionContext> = {}): ActionContext => ({
  articleId: 'a1b2c3d4e5f6',
  sourceUrl: null,
  sourceTitle: null,
  published: true,
  authorPath: '/author/cato',
  today: '2026-12-17',
  ...over,
});

describe('parseActions', () => {
  it('accepts nothing, and a list of up to four', () => {
    expect(parseActions(undefined)).toEqual({ ok: true, actions: [] });
    const four = Array.from({ length: 4 }, () => ({ type: 'discuss' }));
    expect(parseActions(four).ok).toBe(true);
    expect(parseActions([...four, { type: 'discuss' }]).ok).toBe(false);
  });
  it('wants an https link for link types and nothing for derived ones', () => {
    expect(parseActions([{ type: 'read', url: 'http://example.org' }]).ok).toBe(false);
    expect(parseActions([{ type: 'read', url: 'javascript:alert(1)' }]).ok).toBe(false);
    expect(parseActions([{ type: 'read' }]).ok).toBe(false);
    expect(parseActions([{ type: 'learn', url: 'https://example.org/x', title: ' Try ' }])).toEqual(
      { ok: true, actions: [{ type: 'learn', url: 'https://example.org/x', title: 'Try' }] },
    );
    // Derived types carry no link, even if one is sent.
    expect(parseActions([{ type: 'follow', url: 'https://evil.example' }])).toEqual({
      ok: true,
      actions: [{ type: 'follow' }],
    });
  });
  it('knows only the v1 types (no help, no civic)', () => {
    expect(parseActions([{ type: 'help', url: 'https://example.org' }]).ok).toBe(false);
    expect(parseActions([{ type: 'civic' }]).ok).toBe(false);
  });
  it('checks a go date', () => {
    expect(parseActions([{ type: 'go', url: 'https://e.org', date: '2026-02-30x' }]).ok).toBe(
      false,
    );
    expect(parseActions([{ type: 'go', url: 'https://e.org', date: '2027-01-05' }]).ok).toBe(true);
  });
});

describe('resolveActions', () => {
  it('shows nothing for a draft', () => {
    expect(resolveActions(null, ctx({ published: false }))).toEqual([]);
  });
  it('defaults to sources, a response and a follow link', () => {
    const out = resolveActions(null, ctx({ sourceUrl: 'https://news.example/a' }));
    expect(out.map((a) => a.type)).toEqual(['read', 'discuss', 'follow']);
    expect(out[1].href).toBe('/write?respondTo=a1b2c3d4e5f6');
    expect(out[2].href).toBe('/author/cato');
  });
  it('leaves out follow without a profile page, and read without a source', () => {
    expect(resolveActions(null, ctx({ authorPath: null })).map((a) => a.type)).toEqual(['discuss']);
  });
  it('keeps the author’s order and drops a go that is past', () => {
    const out = resolveActions(
      [
        { type: 'go', url: 'https://e.org/past', date: '2026-12-16' },
        { type: 'go', url: 'https://e.org/today', date: '2026-12-17' },
        { type: 'watch_listen', url: 'https://e.org/film' },
      ],
      ctx(),
    );
    expect(out.map((a) => a.href)).toEqual(['https://e.org/today', 'https://e.org/film']);
    expect(out.every((a) => a.external)).toBe(true);
  });
  it('never shows a link that is not https', () => {
    expect(resolveActions([{ type: 'read', url: 'http://e.org' }], ctx())).toEqual([]);
  });
});
