import { describe, expect, it } from 'vitest';

import type { Fetch } from '@/lib/entities/wikidata';

import {
  checkClaim,
  checkWebsite,
  checkXPost,
  claimAddresses,
  listedAt,
  metaCodes,
  newCode,
  postId,
  sameAddress,
} from './proof';

const CODE = 'profile-claim-abcdefgh23456789';
const entity = {
  url: 'https://www.wikidata.org/wiki/Q100',
  ids: { P2002: ['ErikaB'], P856: ['https://erika.example/', 'http://old.example'] },
  times: {} as Record<string, string[]>,
};

/** A small web: Wikidata history, X's embed endpoint and one website. */
function world(options: {
  listedThen?: boolean;
  post?: { author: string; words: string } | null;
  file?: string | null;
  page?: string;
  down?: string[];
}): Fetch {
  return (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (options.down?.includes(url.hostname)) throw new Error('down');
    if (url.hostname === 'www.wikidata.org' && url.pathname === '/w/api.php')
      return Response.json({ query: { pages: { 1: { revisions: [{ revid: 7 }] } } } });
    if (url.hostname === 'www.wikidata.org')
      return Response.json({
        entities: {
          Q100: {
            claims:
              (options.listedThen ?? true)
                ? {
                    P2002: [{ mainsnak: { datavalue: { value: 'erikab' } } }],
                    P856: [{ mainsnak: { datavalue: { value: 'https://www.erika.example' } } }],
                  }
                : {},
          },
        },
      });
    if (url.hostname === 'publish.x.com') {
      if (!options.post) return new Response('{}', { status: 404 });
      return Response.json({
        author_url: 'https://x.com/' + options.post.author,
        html: `<blockquote><p lang="en">${options.post.words}</p>&mdash; someone ${CODE}</blockquote>`,
      });
    }
    if (url.pathname === '/.well-known/profile-claim.txt')
      return options.file == null ? new Response('', { status: 404 }) : new Response(options.file);
    return new Response(options.page ?? '<html><head></head><body></body></html>');
  }) as Fetch;
}
const open = async () => true;

describe('claim addresses', () => {
  it('takes the X account and https websites from the record, each with its statement', () => {
    expect(claimAddresses(entity)).toEqual([
      { method: 'x', address: 'https://x.com/ErikaB', source: entity.url + '#P2002' },
      { method: 'website', address: 'https://erika.example/', source: entity.url + '#P856' },
    ]);
    expect(claimAddresses({ url: entity.url, ids: {} })).toEqual([]);
  });

  it('compares addresses without case, www or a trailing slash', () => {
    expect(sameAddress('https://twitter.com/ErikaB/')).toBe(sameAddress('https://x.com/erikab'));
    expect(sameAddress('https://www.Erika.example/')).toBe(sameAddress('https://erika.example'));
    expect(sameAddress('https://erika.example/a')).not.toBe(sameAddress('https://erika.example'));
  });

  it('makes codes that do not repeat', () => {
    expect(newCode()).toMatch(/^profile-claim-[a-z2-9]{16}$/);
    expect(newCode()).not.toBe(newCode());
  });
});

describe('the record, some days ago', () => {
  const address = claimAddresses(entity)[0]!;
  it('says whether the address was listed then', async () => {
    expect(await listedAt('Q100', address, new Date(), world({}))).toBe('listed');
    expect(await listedAt('Q100', address, new Date(), world({ listedThen: false }))).toBe(
      'not_listed',
    );
  });
  it('is unknown, never listed, when Wikidata cannot be read', async () => {
    expect(await listedAt('Q100', address, new Date(), world({ down: ['www.wikidata.org'] }))).toBe(
      'unknown',
    );
  });
});

describe('a post on X', () => {
  const input = {
    address: 'https://x.com/ErikaB',
    postLink: 'https://twitter.com/whoever/status/123?s=20',
    code: CODE,
  };
  it('reads the post id from a link', () => {
    expect(postId(input.postLink)).toBe('123');
    expect(postId('https://x.com/ErikaB')).toBeNull();
    expect(postId('https://evil.example/x.com/a/status/1')).toBeNull();
  });
  it('verifies when the listed account posted the code', async () => {
    expect(
      await checkXPost(input, world({ post: { author: 'erikab', words: 'hi ' + CODE } })),
    ).toEqual({ ok: true, proofUrl: 'https://x.com/erikab/status/123' });
  });
  it('refuses a post by another account, whatever the link says', async () => {
    expect(
      await checkXPost(
        { ...input, postLink: 'https://x.com/ErikaB/status/123' },
        world({ post: { author: 'impostor', words: CODE } }),
      ),
    ).toEqual({ ok: false, note: 'post_other_account' });
  });
  it('reads only the words of the post, not the signature under it', async () => {
    expect(await checkXPost(input, world({ post: { author: 'ErikaB', words: 'hello' } }))).toEqual({
      ok: false,
      note: 'code_not_in_post',
    });
  });
  it('says so when the post is missing, the link is no post, or X is down', async () => {
    expect(await checkXPost(input, world({ post: null }))).toEqual({
      ok: false,
      note: 'post_not_found',
    });
    expect(await checkXPost({ ...input, postLink: 'my post' }, world({}))).toEqual({
      ok: false,
      note: 'post_link_invalid',
    });
    expect(await checkXPost(input, world({ down: ['publish.x.com'] }))).toEqual({
      ok: false,
      note: 'x_unreachable',
    });
  });
});

describe('a website', () => {
  const input = { address: 'https://erika.example/', code: CODE };
  it('verifies from the well-known file, the code alone on a line', async () => {
    expect(
      await checkWebsite(input, { fetch: world({ file: `# mine\n${CODE}\n` }), validate: open }),
    ).toEqual({ ok: true, proofUrl: 'https://erika.example/.well-known/profile-claim.txt' });
  });
  it('verifies from a meta tag on the listed page', async () => {
    const page = `<head><meta content='${CODE}' name="Profile-Claim"></head>`;
    expect(await checkWebsite(input, { fetch: world({ page }), validate: open })).toEqual({
      ok: true,
      proofUrl: 'https://erika.example/',
    });
    expect(metaCodes('<meta name="description" content="x">')).toEqual([]);
  });
  it('does not accept the code in the body of the page, where a visitor could put it', async () => {
    const page = `<body><p class="comment">${CODE}</p></body>`;
    expect(await checkWebsite(input, { fetch: world({ page }), validate: open })).toEqual({
      ok: false,
      note: 'code_not_on_site',
    });
    expect(
      await checkWebsite(input, { fetch: world({ file: `see ${CODE} here` }), validate: open }),
    ).toEqual({ ok: false, note: 'code_not_on_site' });
  });
  it('never reads an address the guard refuses', async () => {
    let asked = 0;
    const fetchImpl = (async () => {
      asked++;
      return new Response(CODE);
    }) as Fetch;
    expect(await checkWebsite(input, { fetch: fetchImpl, validate: async () => false })).toEqual({
      ok: false,
      note: 'site_unreachable',
    });
    expect(asked).toBe(0);
  });
});

describe('the whole check', () => {
  const base = {
    qid: 'Q100',
    method: 'website' as const,
    address: 'https://erika.example/',
    code: CODE,
    entity,
  };
  it('verifies an address that is listed now, was listed before, and carries the code', async () => {
    expect(await checkClaim(base, { fetch: world({ file: CODE }), validate: open })).toMatchObject({
      ok: true,
    });
  });
  it('stays pending when the address is new on the record', async () => {
    expect(
      await checkClaim(base, { fetch: world({ file: CODE, listedThen: false }), validate: open }),
    ).toEqual({ ok: false, note: 'address_too_new' });
  });
  it('stays pending when the record dropped the address or cannot be read', async () => {
    expect(
      await checkClaim(
        { ...base, entity: { url: entity.url, ids: {}, times: {} } },
        { fetch: world({ file: CODE }), validate: open },
      ),
    ).toEqual({ ok: false, note: 'address_gone' });
    expect(await checkClaim({ ...base, entity: null })).toEqual({
      ok: false,
      note: 'record_unreachable',
    });
    expect(
      await checkClaim(base, {
        fetch: world({ file: CODE, down: ['www.wikidata.org'] }),
        validate: open,
      }),
    ).toEqual({ ok: false, note: 'record_unreachable' });
  });
  it('never verifies a profile whose record gives a date of death', async () => {
    expect(
      await checkClaim(
        { ...base, entity: { ...entity, times: { P570: ['+2001-05-11T00:00:00Z'] } } },
        { fetch: world({ file: CODE }), validate: open },
      ),
    ).toEqual({ ok: false, note: 'deceased' });
  });
  it('has no proof to run without an address', async () => {
    expect(await checkClaim({ ...base, method: 'none', address: null })).toEqual({
      ok: false,
      note: 'no_address',
    });
  });
  it('needs the post link for an X claim', async () => {
    expect(
      await checkClaim(
        { ...base, method: 'x', address: 'https://x.com/ErikaB' },
        { fetch: world({}), validate: open },
      ),
    ).toEqual({ ok: false, note: 'post_link_invalid' });
  });
});
