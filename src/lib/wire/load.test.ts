import { describe, expect, it } from 'vitest';

import { WIRE_SOURCES, loadWire } from './load';

const rss = (title: string, link: string, pubDate: string) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><item><title>${title}</title><link>${link}</link><pubDate>${pubDate}</pubDate></item></channel></rss>`;

describe('loadWire', () => {
  it('prioritizes feeds matching reader places, languages, and safe custom feeds', async () => {
    const fetched: string[] = [];
    const wire = await loadWire(
      async (url) => {
        fetched.push(url);
        if (url === 'https://custom.example.org/rss.xml') {
          return new Response(
            rss('Custom Story', 'https://custom.example.org/1', 'Tue, 08 Dec 2026 08:00:00 GMT'),
          );
        }
        if (url === 'https://meduza.io/rss/all') {
          return new Response(
            rss('Главная новость', 'https://meduza.io/1', 'Tue, 08 Dec 2026 09:00:00 GMT'),
          );
        }
        const source = WIRE_SOURCES.find((s) => s.url === url);
        return new Response(
          rss(`${source?.name ?? 'Feed'} Headline`, `${url}#item`, 'Tue, 08 Dec 2026 12:00:00 GMT'),
        );
      },
      {
        places: ['RU'],
        languages: ['ru'],
        extraFeeds: ['https://custom.example.org/rss.xml', 'http://127.0.0.1/blocked.xml'],
        validate: async (url) => ({ ok: url.startsWith('https://custom.example.org/') }),
      },
    );

    expect(fetched).toContain('https://custom.example.org/rss.xml');
    expect(fetched).not.toContain('http://127.0.0.1/blocked.xml');
    expect(wire.items[0]?.source).toBe('custom.example.org');
    expect(wire.items.slice(1, 4).some((i) => i.source === 'Meduza')).toBe(true);
  });
});
