import { ChainExhaustedError, freeChain, LinkFailure, usableChain } from '@bitbaum/ai-kit';
import { describe, expect, it } from 'vitest';

import { linkCooldown } from '@/lib/ai/capacity';

import { describeFailure } from './execute';

const env = { GROQ_API_KEY: 'test-key' };

describe('a failed reading, as the reader sees it', () => {
  it('says when free capacity comes back when every free model is at its limit', () => {
    const [link] = usableChain(freeChain('BIASLENS'), env);
    linkCooldown.record(
      link!,
      new LinkFailure(link!, 'Rate limit reached: tokens per day', {
        status: 429,
        kind: 'daily',
        retryAfter: 300,
      }),
    );
    const failure = describeFailure(
      new ChainExhaustedError([{ link: link!, message: '429 daily — tokens per day' }]),
      false,
    );
    expect(failure.code).toBe('CAPACITY');
    expect(failure.status).toBe(503);
    expect(failure.message).toMatch(/comes back in about [45] minutes; your text is still here/);
  });

  it('keeps the general message for any other provider error', () => {
    expect(describeFailure(new Error('boom'), false).code).toBe('MODEL_UNAVAILABLE');
    expect(describeFailure(new Error('boom'), true).code).toBe('CANCELLED');
  });
});
