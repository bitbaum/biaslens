import { describe, expect, it } from 'vitest';

import { AI_LENSES, aiLens } from './lenses';

describe('AI lenses', () => {
  it('are a config list that can grow by adding a row', () => {
    expect(AI_LENSES.length).toBeGreaterThanOrEqual(5);
    const ids = AI_LENSES.map((lens) => lens.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const lens of AI_LENSES) {
      expect(aiLens(lens.id)?.premise.en.length).toBeGreaterThan(20);
      expect(lens.label.en).toBeTruthy();
      expect(lens.label.de).toBeTruthy();
      expect(lens.label.fr).toBeTruthy();
      expect(lens.label.ru).toBeTruthy();
    }
  });
});
