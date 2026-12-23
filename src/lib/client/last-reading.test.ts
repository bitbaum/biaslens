import { describe, expect, it } from 'vitest';

import { parseLastReading } from './last-reading';

describe('last reading on this device', () => {
  it('reads a stored id and title', () => {
    expect(parseLastReading(JSON.stringify({ id: 'GZnnqUhLeQ', title: 'A headline' }))).toEqual({
      id: 'GZnnqUhLeQ',
      title: 'A headline',
    });
  });

  it('rejects junk, short ids and missing titles stay usable', () => {
    expect(parseLastReading(null)).toBeNull();
    expect(parseLastReading('not-json')).toBeNull();
    expect(parseLastReading(JSON.stringify({ id: 'no' }))).toBeNull();
    expect(parseLastReading(JSON.stringify({ id: 'GZnnqUhLeQ' }))).toEqual({
      id: 'GZnnqUhLeQ',
      title: '',
    });
  });
});
