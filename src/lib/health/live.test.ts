import { describe, expect, it } from 'vitest';

import { flagsOff, liveHealth } from './live';

describe('live health for the status page', () => {
  it('publishes the build commit and never a key', () => {
    const secret = 'test-groq-key-do-not-print';
    const report = liveHealth({
      GROQ_API_KEY: secret,
      BUILD_COMMIT: '05b0ef0d62b39da844cb3ee9d3cc61a93e9d7299',
      NEXT_PUBLIC_SITE_URL: 'https://example.org',
    });
    expect(report.commit).toBe('05b0ef0d62b39da844cb3ee9d3cc61a93e9d7299');
    expect(JSON.stringify(report)).not.toContain(secret);
  });

  it('lists flags that are built and off, and hides a flag that is on', () => {
    expect(flagsOff({}).map((flag) => flag.name)).toEqual([
      'FEATURE_FIRST_PERSON',
      'FEATURE_AUTHOR_PROFILE',
      'FEATURE_ARTICLE_ACTIONS',
      'FEATURE_AI_LENSES',
      'FEATURE_ARTICLE_IMPORT',
    ]);
    expect(flagsOff({ FEATURE_ARTICLE_IMPORT: '1' }).map((flag) => flag.name)).not.toContain(
      'FEATURE_ARTICLE_IMPORT',
    );
  });
});
