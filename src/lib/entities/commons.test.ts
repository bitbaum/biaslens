import { describe, expect, it } from 'vitest';

import { commonsImage } from './commons';

describe('a profile picture from Wikimedia Commons', () => {
  it('links the file at a width and its page for the credit', () => {
    expect(commonsImage('20130922 Laura Rudas.jpg')).toEqual({
      src: 'https://commons.wikimedia.org/wiki/Special:FilePath/20130922_Laura_Rudas.jpg?width=480',
      page: 'https://commons.wikimedia.org/wiki/File:20130922_Laura_Rudas.jpg',
    });
    expect(commonsImage('Alex Karp (4-5 ratio).jpg', 240)?.src).toBe(
      'https://commons.wikimedia.org/wiki/Special:FilePath/Alex_Karp_(4-5_ratio).jpg?width=240',
    );
  });
  it('shows nothing for a missing file or one that is not a picture', () => {
    expect(commonsImage(null)).toBeNull();
    expect(commonsImage('Speech.ogg')).toBeNull();
  });
});
