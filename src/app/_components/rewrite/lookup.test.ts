import { describe, expect, it } from 'vitest';

import { lookUpUrl } from './AnnotatedText';

describe('looking a passage up', () => {
  it('searches for the speaker by name and the passage’s first words', () => {
    const url = new URL(
      lookUpUrl(
        'Alex Karp',
        '«Wir bedienen keine Diktaturen» und werden es nie tun, auch nicht in Zukunft, niemals wieder.',
      ),
    );
    expect(url.origin).toBe('https://duckduckgo.com');
    expect(url.searchParams.get('q')).toBe(
      '"Alex Karp" Wir bedienen keine Diktaturen und werden es nie tun, auch',
    );
  });
});
