import { ChainExhaustedError, freeChain, LinkFailure, usableChain } from '@bitbaum/ai-kit';
import { describe, expect, it } from 'vitest';

import { freeCapacity, linkCooldown, minutesUntilCapacity } from './capacity';

const env = { GROQ_API_KEY: 'test-key', OPENROUTER_API_KEY: 'test-key' };

describe('free AI capacity', () => {
  it('names the providers that have a key, never the key', () => {
    const capacity = freeCapacity(env);
    expect(capacity.providers).toEqual(expect.arrayContaining(['groq']));
    expect(capacity.links).toBeGreaterThan(1);
    expect(JSON.stringify(capacity)).not.toContain('test-key');
  });

  it('says when capacity comes back when every free model refused with a rate limit', () => {
    const [link] = usableChain(freeChain('BIASLENS'), env);
    linkCooldown.record(
      link!,
      new LinkFailure(link!, 'Rate limit reached: tokens per day', {
        status: 429,
        kind: 'daily',
        retryAfter: 600,
      }),
    );
    expect(freeCapacity(env).cooling.map((item) => item.link)).toHaveLength(1);
    const exhausted = new ChainExhaustedError([
      { link: link!, message: '429 daily — Rate limit reached for model on tokens per day' },
    ]);
    const minutes = minutesUntilCapacity(exhausted);
    expect(minutes).toBeGreaterThanOrEqual(9);
    expect(minutes).toBeLessThanOrEqual(10);
  });

  it('says nothing about capacity when a model failed for another reason', () => {
    const [link] = usableChain(freeChain('BIASLENS'), env);
    expect(
      minutesUntilCapacity(new ChainExhaustedError([{ link: link!, message: '500 server error' }])),
    ).toBeNull();
    expect(minutesUntilCapacity(new Error('boom'))).toBeNull();
  });
});
