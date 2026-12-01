import { describe, expect, it } from 'vitest';

import { badLink } from './CreateProfile';

describe('the links on a profile form', () => {
  it('names the first one that is not a full web address', () => {
    expect(badLink(['https://anja.example/', ''])).toBeNull();
    expect(badLink(['https://anja.example/', 'anja.example'])).toBe(2);
    expect(badLink(['meine Seite', 'https://anja.example/'])).toBe(1);
    expect(badLink(['https://localhost'])).toBe(1);
    expect(badLink(['', ''])).toBeNull();
  });
});
