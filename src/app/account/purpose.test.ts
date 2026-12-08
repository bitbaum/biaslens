import { describe, expect, it } from 'vitest';

import { authPurpose } from './purpose';

describe('authPurpose', () => {
  it('speaks about publishing when the writer came from the composer', () => {
    expect(authPurpose('/write').signIn).toMatch(/^Sign in to publish your piece/);
    expect(authPurpose('/write?topic=judge').signIn).toMatch(/^Sign in to publish your piece/);
    expect(authPurpose('/articles/abc123/edit').signIn).toMatch(/publish your piece/);
    expect(authPurpose('/write').signUp).toMatch(/draft stays in this browser/);
  });

  it('never tells a writer they are here to manage a profile', () => {
    for (const next of ['/write', '/desk', '/articles/abc123', '/workspace', '/'])
      expect(authPurpose(next).signIn).not.toMatch(/profile/);
  });

  it('keeps profile and security for the account page', () => {
    expect(authPurpose('/account').signIn).toBe('Sign in to manage your profile and security.');
  });

  it('offers the own profile after signing up from it', () => {
    expect(authPurpose('/who/new?welcome=1').signUp).toMatch(/own profile/);
  });

  it('names the conversation when the reader came from an article', () => {
    expect(authPurpose('/articles/abc123').signIn).toMatch(/conversation/);
  });
});

describe('authPurpose in the reader’s language', () => {
  it('speaks German and French, never English, when they are chosen', () => {
    expect(authPurpose('/desk', 'de').signIn).toMatch(/^Melden Sie sich an/);
    expect(authPurpose('/write', 'fr').signUp).toMatch(/^Une adresse e-mail/);
    for (const language of ['de', 'de-CH', 'fr', 'ru'] as const)
      for (const next of ['/write', '/desk', '/articles/abc', '/who/Q1/claim', '/who/new', '/'])
        expect(authPurpose(next, language).signIn).not.toMatch(/Sign in/);
  });
});
