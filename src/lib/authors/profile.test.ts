/** What a valid author profile is. Every name and address here is fictional. */
import { describe, expect, it } from 'vitest';

import {
  authorPath,
  handleProblem,
  initialOf,
  isOwnerEmail,
  isPortraitUrl,
  normaliseHandle,
  OWNER_HANDLE,
  parseProfileInput,
} from './profile';

const valid = {
  handle: 'lena-m',
  displayName: 'Lena M.',
  bio: 'I write about my neighbourhood in Zurich.',
  portrait: null,
  links: [{ label: 'My site', url: 'https://example.org/lena' }],
};

describe('a handle', () => {
  it('is stored lowercase, without an @', () => {
    expect(normaliseHandle('  @Lena-M ')).toBe('lena-m');
    expect(authorPath('Lena-M')).toBe('/author/lena-m');
  });

  it('is 3 to 30 letters, digits and single hyphens, starting with a letter', () => {
    expect(handleProblem('lena')).toBeNull();
    expect(handleProblem('lena-m2')).toBeNull();
    expect(handleProblem('le')).toBe('short');
    expect(handleProblem('a'.repeat(31))).toBe('long');
    for (const bad of ['2lena', 'lena--m', 'lena-', 'lena_m', 'lena m', 'léna', 'lena.m'])
      expect(handleProblem(bad), bad).toBe('shape');
  });

  it('is never one of the site’s own words or the product’s name', () => {
    for (const word of ['settings', 'admin', 'write', 'Official', 'biaslens'])
      expect(handleProblem(word), word).toBe('reserved');
  });

  it('is the owner’s alone when it is “cato”', () => {
    expect(handleProblem(OWNER_HANDLE)).toBe('owner');
    expect(handleProblem('CATO')).toBe('owner');
    expect(handleProblem(OWNER_HANDLE, true)).toBeNull();
  });

  it('belongs to the owner only through the product’s own contact address', () => {
    expect(isOwnerEmail('cato@orangecat.ch')).toBe(true);
    expect(isOwnerEmail(' Cato@OrangeCat.ch ')).toBe(true);
    expect(isOwnerEmail('someone@example.org')).toBe(false);
    expect(isOwnerEmail(null)).toBe(false);
  });
});

describe('a profile from the editor', () => {
  it('is cleaned: one-line name and bio, https links with a label', () => {
    const parsed = parseProfileInput({
      ...valid,
      handle: '@Lena-M',
      displayName: '  Lena\n M. ',
      links: [
        { label: '', url: 'https://www.example.org/x' },
        { label: 'empty', url: '  ' },
      ],
    });
    expect(parsed).toEqual({
      ok: true,
      value: {
        ...valid,
        displayName: 'Lena M.',
        links: [{ label: 'example.org', url: 'https://www.example.org/x' }],
      },
    });
  });

  it('names each problem by field', () => {
    const parsed = parseProfileInput({
      handle: 'x',
      displayName: '',
      bio: 'b'.repeat(161),
      portrait: 'https://elsewhere.example/me.jpg',
      links: [{ url: 'http://example.org' }],
    });
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.problems).toEqual([
      { field: 'handle', problem: 'short' },
      { field: 'displayName', problem: 'missing' },
      { field: 'bio', problem: 'long' },
      { field: 'portrait', problem: 'invalid' },
      { field: 'links', problem: 'invalid' },
    ]);
  });

  it('refuses more than four links', () => {
    const links = Array.from({ length: 5 }, (_, i) => ({ label: '', url: `https://e.org/${i}` }));
    const parsed = parseProfileInput({ ...valid, links });
    expect(!parsed.ok && parsed.problems).toEqual([{ field: 'links', problem: 'many' }]);
  });

  it('keeps the owner’s public name, Cato, for the owner', () => {
    const asCato = { ...valid, handle: 'cato', displayName: 'Cato' };
    expect(parseProfileInput(asCato, true).ok).toBe(true);
    expect(!parseProfileInput(asCato).ok && parseProfileInput(asCato)).toMatchObject({
      problems: [
        { field: 'handle', problem: 'owner' },
        { field: 'displayName', problem: 'owner' },
      ],
    });
  });

  it('accepts a portrait the site stored, and nothing else', () => {
    expect(isPortraitUrl('/media/uploads/2026/12/ab12.webp')).toBe(true);
    expect(isPortraitUrl('/media/../secrets')).toBe(false);
    expect(isPortraitUrl('https://elsewhere.example/me.jpg', {})).toBe(false);
    expect(
      isPortraitUrl('https://media.example.org/uploads/a.webp', {
        MEDIA_PUBLIC_BASE: 'https://media.example.org',
      }),
    ).toBe(true);
  });
});

describe('the initial mark', () => {
  it('is the first letter of the name, in capitals', () => {
    expect(initialOf('cato')).toBe('C');
    expect(initialOf('  «Ölga»')).toBe('Ö');
    expect(initialOf('ольга')).toBe('О');
    expect(initialOf('…')).toBe('?');
  });
});
