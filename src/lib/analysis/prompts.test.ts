import { describe, expect, it } from 'vitest';

import { readingSystemPrompt, REPORT_PROMPT_VERSION } from './prompts';

describe('reading prompt: how voices are described', () => {
  it('is a new version, so readings cached under the old rule are made again', () => {
    expect(REPORT_PROMPT_VERSION).toBe('report@4.4');
  });

  it('has voice roles and descriptions translated into the report language', () => {
    const english = readingSystemPrompt('en');
    expect(english).toMatch(/affiliation is how the ARTICLE describes them .* written in English/);
    expect(english).toContain('translate roles, titles and descriptions');
    expect(english).toContain('an organisation’s own name or acronym, as the article spells them');
    expect(english).toMatch(/for an anonymous voice it is a description .* translated/);
    expect(readingSystemPrompt('fr')).toMatch(/affiliation .* written in French/);
  });

  it('keeps quotes in the article’s own language', () => {
    expect(readingSystemPrompt('en')).toContain('in the article’s own language. Never translate');
  });
});
