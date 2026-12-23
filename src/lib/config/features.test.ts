import { describe, expect, it } from 'vitest';

import { FEATURE_FLAGS, featureEnabled, features } from './features';

describe('feature flags', () => {
  it('are off when nothing is set', () => {
    expect(featureEnabled('firstPerson', {})).toBe(false);
    expect(Object.values(features({})).every((on) => on === false)).toBe(true);
  });

  it('are on only for exactly 1', () => {
    expect(featureEnabled('firstPerson', { FEATURE_FIRST_PERSON: '1' })).toBe(true);
    expect(featureEnabled('firstPerson', { FEATURE_FIRST_PERSON: ' 1 ' })).toBe(true);
    for (const value of ['0', 'true', 'yes', 'on', '', '11'])
      expect(featureEnabled('firstPerson', { FEATURE_FIRST_PERSON: value })).toBe(false);
  });

  it('are server variables, never sent to the browser', () => {
    for (const name of Object.values(FEATURE_FLAGS)) expect(name).not.toMatch(/^NEXT_PUBLIC_/);
  });

  it('are not switched on in any committed environment file', async () => {
    const { existsSync, readFileSync } = await import('node:fs');
    for (const file of ['.env.example', '.env.production', 'next.config.ts']) {
      if (!existsSync(file)) continue;
      for (const name of Object.values(FEATURE_FLAGS))
        expect(readFileSync(file, 'utf8')).not.toMatch(new RegExp(`${name}\\s*=\\s*1`));
    }
  });
});
